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
 * The newest MT APK release, read through the API: a private repo answers only there, and the asset
 * URL it gives is the one that hands over the bytes. The answer is kept in KV for five minutes, so a
 * phone only asks a host it already talks to and GitHub is read once in a while.
 */
async function release(env) {
  const CACHE = 'release:v3';
  const fresh = (v) => v && v.code && Date.now() - (v.at || 0) < 5 * 60 * 1000;
  let kept = null;
  try { kept = await env.APPS.get(CACHE, 'json'); } catch (e) { kept = null; }
  if (fresh(kept)) return kept;
  let found = null;
  try {
    const r = await gh(env, `https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { accept: 'application/vnd.github+json' },
    });
    if (r.ok) {
      const rel = await r.json();
      const tag = String(rel.tag_name || '').match(/build-(\d+)/);
      const title = String(rel.name || '').match(/(\d+(?:\.\d+)+)/);
      const asset = (rel.assets || []).find((a) => String(a.name).endsWith('.apk'));
      if (tag && asset) {
        found = {
          code: Number(tag[1]),
          name: title ? title[1] : '',
          size: Number(asset.size) || 0,
          asset: asset.url, // the API asset URL: the one a private repo answers
          at: Date.now(),
        };
      }
    }
  } catch (e) { found = null; }
  if (found) {
    try { await env.APPS.put(CACHE, JSON.stringify(found)); } catch (e) { /* the answer still goes back */ }
    return found;
  }
  return kept;
}

/**
 * What the app reads: the newest build and where to get it.
 *
 * The phone downloads from us, never from GitHub: the repo is private and only this worker holds the
 * key, so `url` is our own /apk.
 */
async function version(env, origin) {
  const rel = await release(env);
  if (!rel) return json({ version: 0, url: '' });
  return json({ version: rel.code, name: rel.name, size: rel.size, url: `${origin}/apk`, at: rel.at });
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
async function apk(env) {
  const rel = await release(env);
  if (!rel || !rel.asset) return json({ error: 'no_release' }, 502);
  let up;
  try {
    // the API asset URL answers a private repo with a short-lived signed address for the bytes
    up = await gh(env, rel.asset, { redirect: 'manual', headers: { accept: 'application/octet-stream' } });
    if (up.status >= 300 && up.status < 400) {
      // that signed address needs no token, and it is only good for a few minutes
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
    'x-mtapk-version': String(rel.code || ''),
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
    if (path === '/apk') return apk(env);
    if (path === '/latest') return latest(env, origin);
    if (path === '/') return json({ ok: true, what: 'mt-apk-sites' });
    return json({ error: 'not_found' }, 404);
  },
};
