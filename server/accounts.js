// Username/password accounts. The admin row is inserted directly into D1, never from this code.
const ITERATIONS = 100000; // the most Workers allows for PBKDF2
const SESSION_DAYS = 180;
const MAX_FAILURES = 10; // wrong passwords per IP + username in 15 minutes
const SIGNUPS_PER_DAY = 5; // per IP address

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (error, status = 400) => json({ error }, status);

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

export async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: ITERATIONS }, key, 256));
}

const validName = (n) => /^[a-z0-9_.]{3,20}$/.test(n);
const validPassword = (p) => typeof p === 'string' && p.length >= 6 && p.length <= 100;

export async function currentUser(request, env) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  return env.DB.prepare(
    'SELECT u.username, u.is_admin, s.token FROM sessions s JOIN users u ON u.username = s.username ' +
    'WHERE s.token = ? AND s.expires > ? AND u.disabled = 0').bind(await sha256(token), Date.now()).first();
}

async function newSession(env, username, isAdmin) {
  const token = random(32);
  await env.DB.prepare('INSERT INTO sessions (token, username, expires) VALUES (?, ?, ?)')
    .bind(await sha256(token), username, Date.now() + SESSION_DAYS * 86400000).run();
  return json({ token, username, admin: !!isAdmin });
}

async function createUser(env, username, password) {
  const salt = random(16);
  const result = await env.DB.prepare('INSERT OR IGNORE INTO users (username, salt, hash, created) VALUES (?, ?, ?, ?)')
    .bind(username, salt, await hashPassword(password, salt), Date.now()).run();
  return result.meta.changes === 1;
}

async function setPassword(env, username, password) {
  const salt = random(16);
  await env.DB.prepare('UPDATE users SET salt = ?, hash = ? WHERE username = ?')
    .bind(salt, await hashPassword(password, salt), username).run();
}

async function removeUser(env, username) {
  await env.DB.prepare('DELETE FROM sessions WHERE username = ?').bind(username).run();
  await env.DB.prepare('DELETE FROM users WHERE username = ? AND is_admin = 0').bind(username).run();
}

/** Counts an event and says whether it is still within the limit. */
async function allow(env, what, limit, seconds) {
  const window = Math.floor(Date.now() / (seconds * 1000));
  const row = await env.DB.prepare(
    'INSERT INTO limits (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n').bind(`${what}:${window}`).first();
  return row.n <= limit;
}

const registrationOpen = async (env) =>
  ((await env.DB.prepare("SELECT v FROM settings WHERE k = 'registration'").first())?.v ?? '1') === '1';

export async function accounts(request, env, path) {
  const method = request.method;
  const body = method === 'POST' ? await request.json().catch(() => ({})) : {};
  const username = String(body.username || '').trim().toLowerCase();
  const password = body.password;
  const ip = request.headers.get('cf-connecting-ip');

  if (path === '/auth/login' && method === 'POST') {
    if (!validName(username) || typeof password !== 'string' || password.length > 100) return fail('wrong_login', 401);
    if (!(await allow(env, `login:${ip}:${username}`, MAX_FAILURES, 900))) return fail('limit', 429);
    const user = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
    if (!user || (await hashPassword(password, user.salt)) !== user.hash) return fail('wrong_login', 401);
    if (user.disabled) return fail('disabled', 403);
    return newSession(env, username, user.is_admin);
  }

  if (path === '/auth/register' && method === 'POST') {
    if (!(await registrationOpen(env))) return fail('closed', 403);
    if (!validName(username)) return fail('bad_username');
    if (!validPassword(password)) return fail('bad_password');
    if (!(await allow(env, `signup:${ip}`, SIGNUPS_PER_DAY, 86400))) return fail('limit', 429);
    if (!(await createUser(env, username, password))) return fail('taken', 409);
    return newSession(env, username, false);
  }

  const me = await currentUser(request, env);
  if (!me) return fail('login', 401);

  if (path === '/auth/me' && method === 'GET') return json({ username: me.username, admin: !!me.is_admin });
  if (path === '/auth/me' && method === 'DELETE') {
    if (me.is_admin) return fail('forbidden', 403);
    await removeUser(env, me.username);
    return json({ ok: true });
  }
  if (path === '/auth/logout' && method === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(me.token).run();
    return json({ ok: true });
  }
  if (path === '/auth/password' && method === 'POST') {
    const user = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(me.username).first();
    if (!(await allow(env, `change:${me.username}`, MAX_FAILURES, 900))) return fail('limit', 429);
    if ((await hashPassword(String(body.old || ''), user.salt)) !== user.hash) return fail('wrong_password', 403);
    if (!validPassword(password)) return fail('bad_password');
    await setPassword(env, me.username, password);
    await env.DB.prepare('DELETE FROM sessions WHERE username = ? AND token != ?').bind(me.username, me.token).run();
    return json({ ok: true });
  }

  if (!me.is_admin) return fail('forbidden', 403);

  if (path === '/admin/users' && method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT username, is_admin AS admin, disabled, created FROM users ORDER BY created DESC LIMIT 500').all();
    return json({ users: results, registration: await registrationOpen(env) });
  }
  if (path === '/admin/users' && method === 'POST') {
    if (!validName(username)) return fail('bad_username');
    if (!validPassword(password)) return fail('bad_password');
    return (await createUser(env, username, password)) ? json({ ok: true }) : fail('taken', 409);
  }
  if (path === '/admin/settings' && method === 'POST') {
    await env.DB.prepare("INSERT OR REPLACE INTO settings (k, v) VALUES ('registration', ?)")
      .bind(body.registration ? '1' : '0').run();
    return json({ ok: true });
  }
  const target = path.match(/^\/admin\/users\/([a-z0-9_.]{3,20})$/)?.[1];
  if (target) {
    const user = await env.DB.prepare('SELECT is_admin FROM users WHERE username = ?').bind(target).first();
    if (!user) return fail('not_found', 404);
    if (user.is_admin) return fail('forbidden', 403); // the admin changes their own password in settings
    if (method === 'DELETE') { await removeUser(env, target); return json({ ok: true }); }
    if (method === 'POST') {
      if (typeof body.disabled === 'boolean') {
        await env.DB.prepare('UPDATE users SET disabled = ? WHERE username = ?').bind(body.disabled ? 1 : 0, target).run();
        if (body.disabled) await env.DB.prepare('DELETE FROM sessions WHERE username = ?').bind(target).run();
      }
      return json({ ok: true });
    }
  }
  return fail('not_found', 404);
}
