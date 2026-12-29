// node server/test.mjs   (Node 22+: uses the built-in SQLite as a stand-in for D1)
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { MIN_VERSION_CODE } from './main.js';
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
const sse = (text) => new Response(text.split('').map((c) =>
  'data: ' + JSON.stringify({ choices: [{ delta: { content: c } }] }) + '\n\n').join('') + 'data: [DONE]\n\n').body;
let aiAnswer = '<!DOCTYPE html><html><body>ok</body></html>';
let aiCalls = 0;
const env = {
  AI: { run: async () => { aiCalls++; return sse(aiAnswer); } },
  DB: { prepare: (sql) => statement(sql) },
  APPS: {
    get: async (k, type) => { const v = store.get(k); return v === undefined ? null : type === 'json' ? JSON.parse(v) : v; },
    put: async (k, v) => void store.set(k, v),
    delete: async (k) => void store.delete(k),
  },
};
// every call the app makes carries its version code, and the server refuses an old one
const call = (method, path, headers = {}, body) =>
  worker.fetch(new Request('https://x.dev' + path, { method, headers: { 'x-app-version': String(MIN_VERSION_CODE), ...headers }, body }), env);
let devices = 0;
const api = async (method, path, token, body) => {
  if (path === '/auth/register') body = { phone: '0100000000' + (devices % 10), device: 'device-000' + devices++, ...body };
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
// subscriptions
await api('POST', '/admin/settings', admin.token, { registration: true });
const reg = (name, phone, device) => api('POST', '/auth/register', null, { username: name, password: 'secret1', phone, device });
const nour = await reg('nour', '01111111111', 'phone-nour-1');
assert.equal(nour.status, 200);
assert.equal((await reg('nour2', '01111111112', 'phone-nour-1')).error, 'device_used');
assert.equal((await reg('nour3', '+201111111111', 'phone-nour-3')).error, 'phone_used');
assert.equal((await reg('nour4', 'abc', 'phone-nour-4')).error, 'bad_phone');
const use = (n, t = nour.token) => api('POST', '/billing/use', t, { id: n.toString(16).padStart(32, '0') });
for (let i = 1; i <= 5; i++) assert.equal((await use(i)).status, 200);
assert.equal((await use(6)).error, 'quota');
assert.equal((await put(1, key, apk, nour.token)).status, 402);
assert.equal((await api('POST', '/admin/users/nour', nour.token, { plan: 'year' })).status, 403);
assert.equal((await api('POST', '/admin/users/nour', admin.token, { plan: 'week' })).status, 200);
let s = await api('GET', '/billing/status', nour.token);
assert.deepEqual([s.plan, s.used, s.limit], ['week', 0, 10]);
for (let i = 10; i < 20; i++) assert.equal((await use(i)).status, 200);
assert.equal((await use(20)).error, 'quota');
assert.equal((await put(1, key, apk, nour.token)).status, 200);
// a paid plan's apps start again at midnight UTC: yesterday's builds are not counted today
db.prepare("UPDATE builds SET created = ? WHERE username = 'nour' AND paid = 1").run(Date.now() - 86400000);
s = await api('GET', '/billing/status', nour.token);
assert.deepEqual([s.used, s.limit], [0, 10]);
assert.equal((await use(30)).status, 200); // the place came back with the new day
s = await api('GET', '/billing/status', nour.token);
assert.deepEqual([s.used], [1]);
const listed = (await api('GET', '/admin/users', admin.token)).users.find((u) => u.username === 'nour');
assert.deepEqual([listed.plan, listed.phone], ['week', '+201111111111']);
db.prepare("UPDATE members SET expires = 1 WHERE username = 'nour'").run(); // the subscription runs out
s = await api('GET', '/billing/status', nour.token);
assert.deepEqual([s.active, s.used, s.limit], [false, 5, 5]);
assert.equal((await put(2, key, apk, nour.token)).status, 402);
assert.equal((await api('DELETE', '/admin/users/nour', admin.token)).status, 200);
assert.equal((await reg('nour5', '01111111111', 'phone-nour-1')).status, 200);
// an old build is refused on every call, and GET /p/:id still serves the apps it made
assert.equal((await call('GET', '/auth/me', { 'x-app-version': '17' })).status, 426);
assert.equal((await call('GET', '/auth/me', { 'x-app-version': '' })).status, 426);
assert.equal((await call('GET', '/auth/me', { 'x-app-version': String(MIN_VERSION_CODE - 1) })).status, 426);
assert.equal((await call('GET', '/auth/me')).status, 401); // right version, just not signed in
assert.equal((await (await call('GET', `/p/${id}`, { 'x-app-version': '1' })).json()).versionCode, 1); // apps made by MT APK, no version header needed
const refused = await (await call('POST', '/auth/login', { 'x-app-version': '17' }, JSON.stringify({ username: 'admin', password: 'test-admin-pass' }))).json();
assert.equal(refused.error, 'update');
assert.ok(refused.message.includes('MT APK') && refused.url.startsWith('https://github.com/subaruflugle/mt-apk/releases'));

// a phone that only opened the app shows up for the admin, then leaves once it registers
const only = 'phone-that-never-registered';
assert.equal((await call('POST', '/install', {}, JSON.stringify({ device: only, version: MIN_VERSION_CODE, versionName: '1.1.2', model: 'Samsung SM-A125' }))).status, 200);
let listed2 = await api('GET', '/admin/users', admin.token);
assert.equal(listed2.installs.length, 1);
assert.equal(listed2.installs[0].model, 'Samsung SM-A125');
assert.equal(listed2.installs[0].versionName, '1.1.2');
assert.equal(listed2.installs[0].device.length, 12); // the id is shortened for the panel
assert.equal((await call('POST', '/install', { 'x-app-version': '17' }, JSON.stringify({ device: only }))).status, 426);
await call('POST', '/install', {}, JSON.stringify({ device: only, version: MIN_VERSION_CODE, versionName: '1.1.2', model: 'Samsung SM-A125' }));
assert.equal((await api('GET', '/admin/users', admin.token)).installs.length, 1); // one row per phone
const hoda = await call('POST', '/auth/register', { 'cf-connecting-ip': '10.9.9.9' },
  JSON.stringify({ username: 'hoda', password: 'secret1', phone: '01055555555', device: only }));
assert.equal(hoda.status, 200);
assert.equal((await api('GET', '/admin/users', admin.token)).installs.length, 0); // now an account
assert.equal((await call('POST', '/install', {}, JSON.stringify({ device: 'x' }))).status, 400);
// the CI emulator is not listed
await call('POST', '/install', {}, JSON.stringify({ device: 'emulator-1', version: MIN_VERSION_CODE, model: 'unknown Android SDK built for x86_64' }));
assert.equal((await api('GET', '/admin/users', admin.token)).installs.length, 0);
// a phone that is signed in is not "without an account"
await call('POST', '/install', { authorization: 'Bearer ' + admin.token },
  JSON.stringify({ device: 'admin-phone-1', version: MIN_VERSION_CODE, model: 'Pixel 7' }));
assert.equal((await api('GET', '/admin/users', admin.token)).installs.length, 0);
// the assistant: one free build a week, no updates on the free plan, and a refusal is not charged
const aiQuota = async (token) => api('GET', '/ai/quota', token);
let q = await aiQuota(admin.token);
assert.equal(q.admin, true);
const mono = (await api('POST', '/admin/users', admin.token, { username: 'ziad', password: 'secret1' })).ok;
assert.ok(mono);
const ziad = (await api('POST', '/auth/login', null, { username: 'ziad', password: 'secret1' })).token;
q = await aiQuota(ziad);
assert.deepEqual([q.plan, q.limit, q.used, q.builds, q.updates], ['free', 1, 0, 0, 0]);
assert.deepEqual([q.split, q.buildsLimit, q.updatesLimit, q.buildsLeft, q.updatesLeft], [false, 1, 1, 1, 0]);
assert.ok(q.resets > Date.now());
// the answer comes back as plain text: the model's chat metadata is stripped in the worker
const gen = async (token, body) => {
  const r = await call('POST', '/ai/generate', { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, JSON.stringify(body));
  return { status: r.status, text: await r.text(), headers: r.headers };
};
let out = await gen(ziad, { idea: 'لعبة ذاكرة', answers: { 'اسم التطبيق': 'ذاكرة' } });
assert.equal(out.status, 200);
assert.ok(out.text.includes('<!DOCTYPE html>'));
q = await aiQuota(ziad);
assert.deepEqual([q.used, q.builds], [1, 1]);
out = await gen(ziad, { idea: 'لعبة تانية' });
assert.equal(out.status, 429);
assert.ok(out.text.includes('حصتك'));
assert.ok(JSON.parse(out.text).message.includes('حصتك'));
assert.equal((await gen(ziad, { idea: 'عدّل اللعبة', mode: 'update', code: '<html></html>' })).status, 402);
// a paid plan keeps two counters, each with the plan's daily number, and they run out apart
await api('POST', '/admin/users/ziad', admin.token, { plan: 'week' });
q = await aiQuota(ziad);
// the paid plan counts by the day, so it starts its own row, apart from the free week it left behind
assert.deepEqual([q.plan, q.limit, q.used], ['week', 5, 0]);
assert.equal(q.split, true);
assert.equal(q.week, 'd' + new Date().toISOString().slice(0, 10)); // the day starts at midnight UTC
assert.deepEqual([q.buildsLimit, q.updatesLimit, q.buildsLeft, q.updatesLeft], [5, 5, 5, 5]);
// a refusal gives the place back
aiAnswer = 'رفض: أنا ببني تطبيقات وألعاب بس.';
out = await gen(ziad, { idea: 'اكتب لي مقال' });
assert.equal(out.status, 200);
q = await aiQuota(ziad);
assert.equal(q.builds, 0); // refunded
aiAnswer = '<!DOCTYPE html><html><body>v2</body></html>';
out = await gen(ziad, { idea: 'زوّد عدّاد', mode: 'update', code: '<html>old</html>' });
assert.equal(out.status, 200);
q = await aiQuota(ziad);
assert.deepEqual([q.used, q.builds, q.updates, q.buildsLeft, q.updatesLeft], [1, 0, 1, 5, 4]);

// renaming a site costs an update, not a build
await call('GET', '/sites/mine', { authorization: 'Bearer ' + ziad }); // makes the sites table
db.prepare("INSERT INTO sites (slug, owner, name, style, admin_user, salt, hash, data, pages, subdomain, created, updated) VALUES ('mysite','ziad','قديم','store','admin','s','h','{}',NULL,NULL,0,0)").run();
const rename = (name, token = ziad) => call('POST', '/sites/mysite/rename', { authorization: 'Bearer ' + token }, JSON.stringify({ name }));
let renamed = await rename('اسم جديد');
assert.equal(renamed.status, 200);
q = await aiQuota(ziad);
assert.deepEqual([q.builds, q.updates, q.buildsLeft, q.updatesLeft], [0, 2, 5, 3]);

// spending every build leaves the updates alone, and the refusal names the counter
for (let i = 0; i < 5; i++) assert.equal((await gen(ziad, { idea: 'لعبة ' + i })).status, 200);
q = await aiQuota(ziad);
assert.deepEqual([q.builds, q.updates, q.buildsLeft, q.updatesLeft], [5, 2, 0, 3]);
let calls = aiCalls;
out = await gen(ziad, { idea: 'لعبة زيادة' });
assert.equal(out.status, 429);
assert.equal(aiCalls, calls); // refused before the model was asked
assert.ok(JSON.parse(out.text).message.includes('إنشاء التطبيقات'));
assert.equal((await gen(ziad, { idea: 'تعديل لسه شغال', mode: 'update', code: '<html>old</html>' })).status, 200);
renamed = await rename('اسم تاني');
assert.equal(renamed.status, 200);
q = await aiQuota(ziad);
assert.deepEqual([q.builds, q.updates, q.buildsLeft, q.updatesLeft], [5, 4, 0, 1]);

// and spending every update leaves the builds alone
assert.equal((await gen(ziad, { idea: 'تعديل أخير', mode: 'update', code: '<html>old</html>' })).status, 200);
q = await aiQuota(ziad);
assert.deepEqual([q.builds, q.updates, q.buildsLeft, q.updatesLeft], [5, 5, 0, 0]);
calls = aiCalls;
out = await gen(ziad, { idea: 'تعديل زيادة', mode: 'update', code: '<html>old</html>' });
assert.equal(out.status, 429);
assert.equal(aiCalls, calls);
assert.ok(JSON.parse(out.text).message.includes('تعديل التطبيقات'));
renamed = await rename('اسم تالت');
assert.equal(renamed.status, 429);
assert.ok((await renamed.json()).message.includes('تعديل'));

// each day is its own row, so both counters start again at midnight UTC
const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
db.prepare('INSERT OR REPLACE INTO ai_uses (username, week, builds, updates) VALUES (?, ?, 5, 5)').run('ziad', 'd' + yesterday);
q = await aiQuota(ziad);
assert.deepEqual([q.builds, q.updates, q.buildsLeft, q.updatesLeft], [5, 5, 0, 0]); // today's row, untouched by yesterday's
assert.equal((await gen(ziad, { idea: 'يوم جديد' })).status, 429);
db.prepare('DELETE FROM ai_uses WHERE username = ? AND week = ?').run('ziad', q.week);
q = await aiQuota(ziad);
assert.deepEqual([q.builds, q.updates, q.buildsLeft, q.updatesLeft], [0, 0, 5, 5]); // a fresh day
assert.equal((await gen(ziad, { idea: 'يوم جديد' })).status, 200);

// the free plan is still one counter a week, and a rename spends it like a build
const waleed = (await api('POST', '/admin/users', admin.token, { username: 'waleed', password: 'secret1' })).ok;
assert.ok(waleed);
const waleedToken = (await api('POST', '/auth/login', null, { username: 'waleed', password: 'secret1' })).token;
db.prepare("INSERT INTO sites (slug, owner, name, style, admin_user, salt, hash, data, pages, subdomain, created, updated) VALUES ('mysite2','waleed','قديم','store','admin','s','h','{}',NULL,NULL,0,0)").run();
const renamed2 = await call('POST', '/sites/mysite2/rename', { authorization: 'Bearer ' + waleedToken }, JSON.stringify({ name: 'جديد' }));
assert.equal(renamed2.status, 200);
q = await aiQuota(waleedToken);
assert.deepEqual([q.plan, q.used, q.split], ['free', 1, false]);
assert.equal((await gen(waleedToken, { idea: 'لعبة' })).status, 429);
console.log('SERVER CHECKS PASSED');
