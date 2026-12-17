// Entry point: per-account cloud save (/sync/*) in front of accounts and updates (worker.js).
// A project's details live in D1, its HTML and icon in KV. The signing key follows the account,
// so a reinstalled MT APK can still update the apps it made before.
import base from './worker.js';

const MAX_BODY = 8 * 1024 * 1024;
const MAX_PROJECTS = 100;
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function whoami(request, env) {
  const headers = { authorization: request.headers.get('authorization') || '' };
  const r = await base.fetch(new Request(new URL('/auth/me', request.url), { headers }), env);
  return r.status === 200 ? (await r.json()).username : null;
}

async function purge(env, user) {
  const { results } = await env.DB.prepare('SELECT id FROM projects WHERE owner = ?').bind(user).all();
  for (const p of results) await env.APPS.delete(`file:${user}:${p.id}`);
  await env.DB.prepare('DELETE FROM projects WHERE owner = ?').bind(user).run();
  await env.DB.prepare('DELETE FROM keys WHERE username = ?').bind(user).run();
}

async function sync(request, env, path, user) {
  const method = request.method;
  let body = {};
  if (method === 'PUT') {
    const text = await request.text();
    if (text.length > MAX_BODY) return json({ error: 'too_big' }, 413);
    try { body = JSON.parse(text); } catch { return json({ error: 'bad_request' }, 400); }
  }
  if (path === '/sync/key') {
    if (method === 'PUT' && typeof body.key === 'string' && body.key.length < 20000) {
      // the first key wins: every device of this account must sign with the same one
      await env.DB.prepare('INSERT OR IGNORE INTO keys (username, p12) VALUES (?, ?)').bind(user, body.key).run();
    }
    const row = await env.DB.prepare('SELECT p12 FROM keys WHERE username = ?').bind(user).first();
    return json({ key: row ? row.p12 : null });
  }
  if (path === '/sync/projects' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, updated FROM projects WHERE owner = ?').bind(user).all();
    return json({ projects: results });
  }
  const id = path.match(/^\/sync\/projects\/([0-9a-f]{32})$/)?.[1];
  if (!id) return json({ error: 'not_found' }, 404);
  const row = await env.DB.prepare('SELECT data FROM projects WHERE owner = ? AND id = ?').bind(user, id).first();
  if (method === 'GET') {
    const files = row && (await env.APPS.get(`file:${user}:${id}`, 'json'));
    return files ? json({ project: JSON.parse(row.data), ...files }) : json({ error: 'not_found' }, 404);
  }
  if (method === 'DELETE') {
    await env.APPS.delete(`file:${user}:${id}`);
    await env.DB.prepare('DELETE FROM projects WHERE owner = ? AND id = ?').bind(user, id).run();
    return json({ ok: true });
  }
  if (method !== 'PUT' || !body.project || typeof body.icon !== 'string') return json({ error: 'bad_request' }, 400);
  if (!row) {
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM projects WHERE owner = ?').bind(user).first();
    if (count.n >= MAX_PROJECTS) return json({ error: 'limit' }, 429);
  }
  await env.APPS.put(`file:${user}:${id}`, JSON.stringify({ html: body.html ?? null, icon: body.icon }));
  await env.DB.prepare('INSERT OR REPLACE INTO projects (owner, id, data, updated) VALUES (?, ?, ?, ?)')
    .bind(user, id, JSON.stringify(body.project), Number(body.project.updated) || 0).run();
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/sync/')) {
      const user = await whoami(request, env);
      return user ? sync(request, env, path, user) : json({ error: 'login' }, 401);
    }
    if (request.method === 'DELETE' && (path === '/auth/me' || path.startsWith('/admin/users/'))) {
      const user = path === '/auth/me' ? await whoami(request, env) : path.split('/').pop();
      const response = await base.fetch(request, env);
      if (response.status === 200) await purge(env, user);
      return response;
    }
    return base.fetch(request, env);
  },
};
