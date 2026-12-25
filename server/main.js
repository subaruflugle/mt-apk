// Entry point: subscriptions and one-account-per-device, in front of index.js (cloud save) and worker.js.
// Plans are activated by the admin after payment; limits are enforced here, not only in the app.
import base from './index.js';

export const PLANS = {
  week: { days: 7, limit: 10 },
  month: { days: 30, limit: 15 },
  year: { days: 365, limit: 300 },
};
const FREE_LIMIT = 5;
// The app on the phone must be at least this version code; an older one is refused on every call
// until it updates. It is the version code of the release published with this server code.
export const MIN_VERSION_CODE = 18;
const DOWNLOAD = 'https://github.com/subaruflugle/mt-apk/releases/latest';
const UPDATE_MESSAGE = 'هذا الإصدار من MT APK قديم. حدّث التطبيق عشان تكمل.';
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const hex = async (text) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');

async function whoami(request, env) {
  const headers = { authorization: request.headers.get('authorization') || '' };
  const r = await base.fetch(new Request(new URL('/auth/me', request.url), { headers }), env);
  return r.status === 200 ? r.json() : null;
}

/** Calls the MT APK app makes. An app it made only reads GET /p/:id, so it is never version-checked. */
export function fromBuilder(path, method) {
  return path.startsWith('/auth/') || path.startsWith('/admin/') || path.startsWith('/billing/') ||
    path.startsWith('/sync/') || path === '/install' || (path.startsWith('/p/') && method !== 'GET');
}

export function normalizePhone(input) {
  let p = String(input || '').replace(/[\s\-()]/g, '').replace(/^00/, '+');
  if (/^01\d{9}$/.test(p)) p = '+2' + p; // Egyptian mobile without the country code
  if (/^\d/.test(p)) p = '+' + p;
  return /^\+[1-9]\d{7,14}$/.test(p) ? p : null;
}

async function status(env, me) {
  const m = await env.DB.prepare('SELECT plan, started, expires FROM members WHERE username = ?').bind(me.username).first();
  const active = !!(m && PLANS[m.plan] && m.expires > Date.now());
  // free creations count for the life of the account, paid ones since the last activation
  const row = active
    ? await env.DB.prepare('SELECT COUNT(*) AS n FROM builds WHERE username = ? AND paid = 1 AND created >= ?')
        .bind(me.username, m.started).first()
    : await env.DB.prepare('SELECT COUNT(*) AS n FROM builds WHERE username = ? AND paid = 0').bind(me.username).first();
  const contact = await env.DB.prepare("SELECT v FROM settings WHERE k = 'whatsapp'").first();
  return {
    admin: !!me.admin,
    active,
    plan: active ? m.plan : null,
    expires: active ? m.expires : null,
    used: row.n,
    limit: me.admin ? null : active ? PLANS[m.plan].limit : FREE_LIMIT,
    whatsapp: contact ? contact.v : null,
  };
}

async function register(request, env) {
  const body = await request.clone().json().catch(() => ({}));
  const username = String(body.username || '').trim().toLowerCase();
  const phone = normalizePhone(body.phone);
  if (!phone) return json({ error: 'bad_phone' }, 400);
  if (typeof body.device !== 'string' || body.device.length < 8 || body.device.length > 100) return json({ error: 'device_used' }, 400);
  const device = await hex(body.device);
  // let the account code report bad names and taken names
  if (!/^[a-z0-9_.]{3,20}$/.test(username) ||
      (await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first())) {
    return base.fetch(request, env);
  }
  if (await env.DB.prepare('SELECT 1 FROM members WHERE device = ?').bind(device).first()) return json({ error: 'device_used' }, 409);
  if (await env.DB.prepare('SELECT 1 FROM members WHERE phone = ?').bind(phone).first()) return json({ error: 'phone_used' }, 409);
  await env.DB.prepare('INSERT OR REPLACE INTO members (username, phone, device) VALUES (?, ?, ?)').bind(username, phone, device).run();
  const response = await base.fetch(request, env);
  if (response.status !== 200) await env.DB.prepare('DELETE FROM members WHERE username = ?').bind(username).run();
  return response;
}

/** Every start of the app leaves a record, so the admin sees people who never registered. */
async function install(request, env) {
  const body = await request.json().catch(() => ({}));
  if (typeof body.device !== 'string' || body.device.length < 8 || body.device.length > 100) return json({ error: 'bad_request' }, 400);
  const device = await hex(body.device);
  const now = Date.now();
  const version = Number(body.version) || 0;
  const name = typeof body.versionName === 'string' ? body.versionName.slice(0, 20) : null;
  const model = typeof body.model === 'string' ? body.model.slice(0, 60) : null;
  // the build's own emulator is not a person: keep it out of the admin's list
  if (model && /SDK built for/.test(model)) return json({ ok: true });
  // a phone that is signed in is not "without an account"
  const me = request.headers.get('authorization') ? await whoami(request, env) : null;
  await env.DB.prepare(
    'INSERT INTO installs (device, first, last, version, version_name, model, username) VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6) ' +
    'ON CONFLICT(device) DO UPDATE SET last = ?2, version = ?3, version_name = ?4, model = COALESCE(?5, model), ' +
    'username = COALESCE(?6, username)')
    .bind(device, now, version, name, model, me ? me.username : null).run();
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const method = request.method;

    if (fromBuilder(path, method) && !(Number(request.headers.get('x-app-version')) >= MIN_VERSION_CODE)) {
      return json({ error: 'update', minVersion: MIN_VERSION_CODE, url: DOWNLOAD, message: UPDATE_MESSAGE }, 426);
    }
    if (path === '/install' && method === 'POST') return install(request, env);

    if (path === '/auth/register' && method === 'POST') return register(request, env);

    if (path.startsWith('/billing/')) {
      const me = await whoami(request, env);
      if (!me) return json({ error: 'login' }, 401);
      if (path === '/billing/status' && method === 'GET') return json(await status(env, me));
      if (path === '/billing/use' && method === 'POST') {
        const id = String((await request.json().catch(() => ({}))).id || '');
        if (!/^[0-9a-f]{32}$/.test(id)) return json({ error: 'bad_request' }, 400);
        const s = await status(env, me);
        // one statement, so two requests at once cannot both take the last place
        const counted = s.active ? 'paid = 1 AND created >= ?4' : 'paid = 0 AND created >= ?4';
        const since = s.active
          ? (await env.DB.prepare('SELECT started FROM members WHERE username = ?').bind(me.username).first()).started
          : 0;
        const result = await env.DB.prepare(
          `INSERT OR IGNORE INTO builds (username, id, created, paid) SELECT ?1, ?2, ?3, ?5 ` +
          `WHERE (SELECT COUNT(*) FROM builds WHERE username = ?1 AND ${counted}) < ?6`)
          .bind(me.username, id, Date.now(), since, s.active ? 1 : 0, s.limit ?? 1000000000).run();
        return result.meta.changes === 1 ? json({ ok: true }) : json({ error: 'quota' }, 402);
      }
      return json({ error: 'not_found' }, 404);
    }

    // publishing an update is a subscriber feature
    if (method === 'PUT' && path.startsWith('/p/')) {
      const me = await whoami(request, env);
      if (me && !me.admin && !(await status(env, me)).active) return json({ error: 'sub' }, 402);
    }

    const target = path.match(/^\/admin\/users\/([a-z0-9_.]{3,20})$/)?.[1];
    if (target && method === 'POST') {
      const body = await request.clone().json().catch(() => ({}));
      if (typeof body.plan === 'string') {
        const me = await whoami(request, env);
        if (!me || !me.admin) return json({ error: 'forbidden' }, 403);
        if (body.plan !== 'none' && !Object.hasOwn(PLANS, body.plan)) return json({ error: 'bad_request' }, 400);
        if (!(await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(target).first())) return json({ error: 'not_found' }, 404);
        const plan = body.plan === 'none' ? null : body.plan;
        const now = Date.now();
        await env.DB.prepare(
          'INSERT INTO members (username, plan, started, expires) VALUES (?1, ?2, ?3, ?4) ' +
          'ON CONFLICT(username) DO UPDATE SET plan = ?2, started = ?3, expires = ?4')
          .bind(target, plan, now, plan ? now + PLANS[plan].days * 86400000 : 0).run();
        return json({ ok: true });
      }
    }

    const removing = method === 'DELETE' && (path === '/auth/me' || target);
    const removed = removing ? (path === '/auth/me' ? (await whoami(request, env))?.username : target) : null;
    const response = await base.fetch(request, env);
    if (removed && response.status === 200) {
      await env.DB.prepare('DELETE FROM members WHERE username = ?').bind(removed).run();
      await env.DB.prepare('DELETE FROM builds WHERE username = ?').bind(removed).run();
    }
    if (path === '/admin/users' && method === 'GET' && response.status === 200) {
      const data = await response.json();
      const { results } = await env.DB.prepare('SELECT username, phone, device, plan, expires FROM members').all();
      const extra = new Map(results.map((r) => [r.username, r]));
      data.users = data.users.map((u) => {
        const m = extra.get(u.username) || {};
        const active = m.plan && m.expires > Date.now();
        return { ...u, phone: m.phone || null, plan: active ? m.plan : null, expires: active ? m.expires : null };
      });
      // phones that started the app without an account, so the admin sees everyone
      const linked = new Set(results.map((r) => r.device).filter(Boolean));
      const { results: installs } = await env.DB.prepare(
        'SELECT device, first, last, version, version_name, model, username FROM installs ORDER BY last DESC LIMIT 500').all();
      data.installs = installs.filter((i) => !i.username && !linked.has(i.device)).map((i) => ({
        device: i.device.slice(0, 12), first: i.first, last: i.last,
        version: i.version, versionName: i.version_name, model: i.model,
      }));
      return json(data);
    }
    return response;
  },
};
