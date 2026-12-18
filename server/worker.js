// Server for MT APK: accounts and app updates. Bindings: APPS (Workers KV), DB (D1, see schema.sql).
//   GET    /p/:id           -> latest version of a project
//   GET    /p/:id/:code.apk -> the APK
//   PUT    /p/:id           -> publish (logged in; headers: x-key, x-version-code)
//   DELETE /p/:id           -> remove (logged in; header: x-key)
//   /auth/*, /admin/*       -> accounts, see accounts.js
// The id and key are random and created by MT APK. Android itself refuses an update that is not
// signed with the same key as the installed app.
import { accounts, currentUser } from './accounts.js';

const MAX_SIZE = 24 * 1024 * 1024; // apps with ad SDKs are bigger (KV allows 25 MB)
const UPLOADS_PER_DAY = 30; // per IP address
const PROJECTS_PER_DAY = 10; // new projects per IP address

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const hash = async (text) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/auth/') || url.pathname.startsWith('/admin/')) return accounts(request, env, url.pathname);
    const match = url.pathname.match(/^\/p\/([0-9a-f]{32})(?:\/(\d{1,9})\.apk)?$/);
    if (!match) return json({ error: 'not_found' }, 404);
    const [, id, file] = match;
    const meta = await env.APPS.get('meta:' + id, 'json');

    if (request.method === 'GET') {
      if (!meta) return json({ error: 'not_found' }, 404);
      if (!file) return json({ versionCode: meta.code, url: `${url.origin}/p/${id}/${meta.code}.apk` });
      const apk = await env.APPS.get(`apk:${id}:${file}`, 'arrayBuffer');
      if (!apk) return json({ error: 'not_found' }, 404);
      return new Response(apk, {
        headers: { 'content-type': 'application/vnd.android.package-archive', 'content-disposition': 'attachment; filename="update.apk"' },
      });
    }

    if (!(await currentUser(request, env))) return json({ error: 'login' }, 401);
    const key = request.headers.get('x-key') || '';
    if (file || !/^[0-9a-f]{64}$/.test(key)) return json({ error: 'forbidden' }, 403);
    const owner = await hash(key);
    if (meta && meta.owner !== owner) return json({ error: 'forbidden' }, 403);

    if (request.method === 'DELETE') {
      if (meta) {
        await env.APPS.delete(`apk:${id}:${meta.code}`);
        await env.APPS.delete('meta:' + id);
      }
      return json({ ok: true });
    }
    if (request.method !== 'PUT') return json({ error: 'method' }, 405);

    const code = Number(request.headers.get('x-version-code'));
    if (!Number.isInteger(code) || code < 1 || code > 999999999) return json({ error: 'bad_version' }, 400);
    if (meta && code <= meta.code) return json({ error: 'old_version' }, 409);
    if (Number(request.headers.get('content-length')) > MAX_SIZE) return json({ error: 'too_big' }, 413);
    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_SIZE) return json({ error: 'too_big' }, 413);
    const head = new Uint8Array(body, 0, Math.min(4, body.byteLength));
    if (head[0] !== 0x50 || head[1] !== 0x4b || head[2] !== 3 || head[3] !== 4) return json({ error: 'not_apk' }, 400);

    const limit = `limit:${request.headers.get('cf-connecting-ip')}:${new Date().toISOString().slice(0, 10)}`;
    const used = (await env.APPS.get(limit, 'json')) || { uploads: 0, projects: 0 };
    if (used.uploads >= UPLOADS_PER_DAY || (!meta && used.projects >= PROJECTS_PER_DAY)) return json({ error: 'limit' }, 429);
    used.uploads++;
    if (!meta) used.projects++;
    await env.APPS.put(limit, JSON.stringify(used), { expirationTtl: 172800 });

    await env.APPS.put(`apk:${id}:${code}`, body);
    await env.APPS.put('meta:' + id, JSON.stringify({ code, owner }));
    if (meta) await env.APPS.delete(`apk:${id}:${meta.code}`);
    return json({ ok: true });
  },
};
