// node server/test.mjs   (Node 22+: uses the built-in SQLite as a stand-in for D1)
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from './index.js';
import { hashPassword } from './accounts.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'));
const statement = (sql, args = []) => ({
  bind: (...a) => statement(sql, a),
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
});
const store = new Map();
const env = {
  DB: { prepare: (sql) => statement(sql) },
  APPS: {
    get: async (k, type) => { const v = store.get(k); return v === undefined ? null : type === 'json' ? JSON.parse(v) : v; },
    put: async (k, v) => void store.set(k, v),
    delete: async (k) => void store.delete(k),
  },
};
const call = (method, path, headers = {}, body) =>
  worker.fetch(new Request('https://x.dev' + path, { method, headers, body }), env);
const api = async (method, path, token, body) => {
  const r = await call(method, path, token ? { authorization: 'Bearer ' + token } : {}, body && JSON.stringify(body));
  return { status: r.status, ...(await r.json()) };
};

db.prepare('INSERT INTO users (username, salt, hash, is_admin, created) VALUES (?, ?, ?, 1, 0)')
  .run('admin', 's', await hashPassword('test-admin-pass', 's'));
const admin = (await api('POST', '/auth/login', null, { username: 'Admin', password: 'test-admin-pass' }));
assert.equal(admin.admin, true);
assert.equal((await api('POST', '/auth/login', null, { username: 'admin', password: 'wrong-pass' })).status, 401);
const user = await api('POST', '/auth/register', null, { username: 'sara', password: 'secret1' });
assert.equal(user.admin, false);
assert.equal((await api('POST', '/auth/register', null, { username: 'sara', password: 'secret1' })).status, 409);
assert.equal((await api('POST', '/auth/register', null, { username: 'admin', password: 'secret1' })).status, 409);
assert.equal((await api('GET', '/admin/users', user.token)).status, 403);
assert.equal((await api('GET', '/admin/users', admin.token)).users.length, 2);
assert.equal((await api('DELETE', '/admin/users/admin', admin.token)).status, 403);
assert.equal((await api('POST', '/auth/password', user.token, { old: 'nope', password: 'secret2' })).status, 403);
assert.equal((await api('POST', '/auth/password', user.token, { old: 'secret1', password: 'secret2' })).status, 200);
await api('POST', '/admin/users/sara', admin.token, { disabled: true });
assert.equal((await api('GET', '/auth/me', user.token)).status, 401);
assert.equal((await api('POST', '/auth/login', null, { username: 'sara', password: 'secret2' })).status, 403);
await api('POST', '/admin/settings', admin.token, { registration: false });
assert.equal((await api('POST', '/auth/register', null, { username: 'omar', password: 'secret1' })).status, 403);
assert.equal((await api('POST', '/admin/users', admin.token, { username: 'omar', password: 'secret1' })).status, 200);
assert.equal((await api('DELETE', '/admin/users/omar', admin.token)).status, 200);
for (let i = 0; i < 11; i++) await api('POST', '/auth/login', null, { username: 'ghost', password: 'xxxxxx' });
assert.equal((await api('POST', '/auth/login', null, { username: 'ghost', password: 'xxxxxx' })).status, 429);

// publishing needs a login and the project's own key
const id = 'a'.repeat(32), key = 'b'.repeat(64), apk = new Uint8Array([0x50, 0x4b, 3, 4, 9]);
const put = (code, k = key, body = apk, token = admin.token) =>
  call('PUT', '/p/' + id, { 'x-key': k, 'x-version-code': String(code), authorization: 'Bearer ' + token }, body);
assert.equal((await call('GET', '/p/' + id)).status, 404);
assert.equal((await put(1, key, apk, '')).status, 401);
assert.equal((await put(1)).status, 200);
assert.deepEqual(await (await call('GET', '/p/' + id)).json(), { versionCode: 1, url: `https://x.dev/p/${id}/1.apk` });
assert.equal((await put(2, 'c'.repeat(64))).status, 403);
assert.equal((await put(1)).status, 409);
assert.equal((await put(2, key, new Uint8Array([1, 2, 3, 4]))).status, 400);
assert.equal((await put(2)).status, 200);
assert.equal((await call('GET', `/p/${id}/1.apk`)).status, 404);
assert.equal((await (await call('GET', `/p/${id}/2.apk`)).arrayBuffer()).byteLength, 5);
assert.equal((await call('DELETE', '/p/' + id, { 'x-key': key })).status, 401);
assert.equal((await call('DELETE', '/p/' + id, { 'x-key': key, authorization: 'Bearer ' + admin.token })).status, 200);
assert.equal((await call('GET', '/p/' + id)).status, 404);
// cloud save: private per account, first key wins, removed with the account
const a = (await api('POST', '/admin/users', admin.token, { username: 'mona', password: 'secret1' })).ok;
assert.ok(a);
const mona = (await api('POST', '/auth/login', null, { username: 'mona', password: 'secret1' })).token;
const put2 = (path, token, body) => call('PUT', path, { authorization: 'Bearer ' + token }, JSON.stringify(body));
assert.equal((await (await put2('/sync/key', mona, { key: 'K1' })).json()).key, 'K1');
assert.equal((await (await put2('/sync/key', mona, { key: 'K2' })).json()).key, 'K1');
const path = '/sync/projects/' + 'd'.repeat(32);
assert.equal((await put2(path, mona, { project: { updated: 5 }, html: 'aGk=', icon: 'aWM=' })).status, 200);
assert.deepEqual((await api('GET', '/sync/projects', mona)).projects.map((p) => p.updated), [5]);
assert.equal((await api('GET', path, mona)).html, 'aGk=');
assert.equal((await api('GET', path, admin.token)).status, 404);
assert.equal((await api('GET', '/sync/projects', '')).status, 401);
assert.equal((await api('DELETE', '/admin/users/mona', admin.token)).status, 200);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM projects').get().n, 0);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM keys').get().n, 0);
console.log('SERVER CHECKS PASSED');
