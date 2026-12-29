// The sites worker: one website per MT APK account, each on its own free <name>.pages.dev.
// It shares the app server's database and KV, so an MT APK login works here as it does there.
// Bindings: DB (D1), APPS (KV), CF_ACCOUNT (text), CF_TOKEN (secret, Pages:Edit).
import { sites, siteLimit } from './sites.js';
import { currentUser } from './accounts.js';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const REPO = 'subaruflugle/mt-apk';

/**
 * GitHub with the read token: the repo is private, so every call carries the worker's own secret
 * (GH_TOKEN, Contents: Read-only on this repo). The token never leaves the worker.
 */
function gh(env, url, init) {
  const headers = Object.assign({ 'user-agent': 'mt-apk-sites' }, (init && init.headers) || {});
  if (env.GH_TOKEN) headers.authorization = 'Bearer ' + env.GH_TOKEN;
  return fetch(url, Object.assign({}, init || {}, { headers }));
}

/**
 * The newest MT APK release, for the app's own update check.
 *
 * The phone used to ask GitHub itself; behind a carrier's shared address that request comes back
 * empty and the app said nothing at all. This worker asks GitHub once every ten minutes and keeps
 * the answer in KV, so the phone only has to reach a host it already talks to.
 */
async function version(env, origin) {
  const CACHE = 'release:v2';
  const fresh = async (v) => v && v.version && Date.now() - (v.at || 0) < 5 * 60 * 1000;
  let kept = null;
  try { kept = await env.APPS.get(CACHE, 'json'); } catch (e) { kept = null; }
  if (await fresh(kept)) return json(kept);
  const page = `https://github.com/${REPO}/releases/latest`;
  let found = null;
  try {
    const r = await gh(env, page, { redirect: 'manual' });
    const where = r.headers.get('location') || '';
    const m = where.match(/\/releases\/tag\/build-(\d+)/);
    if (m) {
      const n = Number(m[1]);
      const asset = `https://github.com/${REPO}/releases/download/build-${n}/mt-apk.apk`;
      let name = '';
      let size = 0;
      try {
        const tag = await gh(env, `https://github.com/${REPO}/releases/tag/build-${n}`);
        const title = (await tag.text()).match(/MT APK\s+(\d+(?:\.\d+)+)/);
        if (title) name = title[1];
      } catch (e) { name = ''; }
      try {
        // one byte is enough to learn the size, and it works the same on a private release
        const head = await gh(env, asset, { headers: { range: 'bytes=0-0' } });
        const range = head.headers.get('content-range') || '';
        const total = range.match(/\/(\d+)\s*$/);
        size = total ? Number(total[1]) : Number(head.headers.get('content-length') || 0) || 0;
      } catch (e) { size = 0; }
      // the phone downloads from us, never from GitHub: the repo is private and only we carry the key
      found = { version: n, name, size, url: `${origin}/apk`, asset, at: Date.now() };
    }
  } catch (e) { found = null; }
  if (found) {
    try { await env.APPS.put(CACHE, JSON.stringify(found)); } catch (e) { /* the answer still goes back */ }
    return json(found);
  }
  return json(kept || { version: 0, url: '' });
}

/**
 * A site's own pages live on its pages.dev subdomain, so everything it asks this worker for is
 * cross-origin: without these headers the browser throws the answer away, and a preflight that
 * this worker does not answer means the upload never leaves the phone at all.
 */
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization',
  'access-control-max-age': '86400',
};

async function withCors(request, run) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const res = await run();
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(CORS)) out.headers.set(k, v);
  return out;
}

/**
 * {version, code, size} for the site's own page to read from the browser.
 *
 * The page is a static file, so the number it shows has to come from somewhere live; this answers
 * with CORS open to our site and a five-minute cache, and says nothing about where the file lives.
 */
async function latest(env, origin) {
  const v = await version(env, origin);
  let info = null;
  try { info = await v.json(); } catch (e) { info = null; }
  const body = JSON.stringify({
    version: (info && info.name) || '',
    code: (info && info.version) || 0,
    size: (info && info.size) || 0,
  });
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, OPTIONS',
      'cache-control': 'public, max-age=300',
    },
  });
}

/**
 * The newest APK itself, streamed through this worker.
 *
 * A redirect would put the release host in the phone's address bar, so the bytes come back from
 * here instead, with an Android content type and the file's own name.
 */
async function apk(env, origin) {
  const v = await version(env, origin);
  let info = null;
  try { info = await v.json(); } catch (e) { info = null; }
  const target = info && (info.asset || info.url);
  if (!target) return json({ error: 'no_release' }, 502);
  let up;
  try {
    up = await gh(env, target, { redirect: 'manual' });
    if (up.status >= 300 && up.status < 400) {
      // GitHub hands over a short-lived signed address for the asset: that one needs no token
      const where = up.headers.get('location');
      up = where ? await fetch(where) : null;
    }
  } catch (e) {
    return json({ error: 'release_unreachable' }, 502);
  }
  if (!up || !up.ok || !up.body) return json({ error: 'release_unreachable' }, 502);
  const headers = {
    'content-type': 'application/vnd.android.package-archive',
    'content-disposition': 'attachment; filename="mt-apk.apk"',
    'cache-control': 'public, max-age=300',
    'x-mtapk-version': String((info && info.version) || ''),
  };
  const length = up.headers.get('content-length');
  if (length) headers['content-length'] = length;
  return new Response(up.body, { status: 200, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const origin = url.origin;
    if (request.method === 'OPTIONS' && path === '/latest') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, OPTIONS',
          'access-control-max-age': '86400',
        },
      });
    }
    if (path === '/site/create') {
      if (request.method !== 'POST') return json({ error: 'method' }, 405);
      const me = await currentUser(request, env);
      if (!me) return json({ error: 'login' }, 401);
      return sites(request, env, path, await siteLimit(env, me));
    }
    if (path === '/sites/mine' || path.startsWith('/sites/')) return sites(request, env, path);
    if (path.startsWith('/s/')) return withCors(request, () => sites(request, env, path));
    if (path === '/version') return version(env, origin);
    // the download button on our own site: the newest APK, straight from us, never a stale copy
    if (path === '/apk') return apk(env, origin);
    if (path === '/latest') return latest(env, origin);
    if (path === '/') return json({ ok: true, what: 'mt-apk-sites' });
    return json({ error: 'not_found' }, 404);
  },
};
