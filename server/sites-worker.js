// The sites worker: one website per MT APK account, each on its own free <name>.pages.dev.
// It shares the app server's database and KV, so an MT APK login works here as it does there.
// Bindings: DB (D1), APPS (KV), CF_ACCOUNT (text), CF_TOKEN (secret, Pages:Edit).
import { sites, siteLimit } from './sites.js';
import { currentUser } from './accounts.js';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/**
 * The newest MT APK release, for the app's own update check.
 *
 * The phone used to ask GitHub itself; behind a carrier's shared address that request comes back
 * empty and the app said nothing at all. This worker asks GitHub once every ten minutes and keeps
 * the answer in KV, so the phone only has to reach a host it already talks to.
 */
async function version(env) {
  const CACHE = 'release:latest';
  const fresh = async (v) => v && v.version && Date.now() - (v.at || 0) < 10 * 60 * 1000;
  let kept = null;
  try { kept = await env.APPS.get(CACHE, 'json'); } catch (e) { kept = null; }
  if (await fresh(kept)) return json(kept);
  const page = 'https://github.com/subaruflugle/mt-apk/releases/latest';
  let found = null;
  try {
    const r = await fetch(page, { redirect: 'manual', headers: { 'user-agent': 'mt-apk-sites' } });
    const where = r.headers.get('location') || '';
    const m = where.match(/\/releases\/tag\/build-(\d+)/);
    if (m) {
      const n = Number(m[1]);
      found = { version: n, url: `https://github.com/subaruflugle/mt-apk/releases/download/build-${n}/mt-apk.apk`, at: Date.now() };
    }
  } catch (e) { found = null; }
  if (found) {
    try { await env.APPS.put(CACHE, JSON.stringify(found)); } catch (e) { /* the answer still goes back */ }
    return json(found);
  }
  return json(kept || { version: 0, url: '' });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/site/create') {
      if (request.method !== 'POST') return json({ error: 'method' }, 405);
      const me = await currentUser(request, env);
      if (!me) return json({ error: 'login' }, 401);
      return sites(request, env, path, await siteLimit(env, me));
    }
    if (path === '/sites/mine' || path.startsWith('/sites/')) return sites(request, env, path);
    if (path.startsWith('/s/')) return sites(request, env, path);
    if (path === '/version') return version(env);
    if (path === '/') return json({ ok: true, what: 'mt-apk-sites' });
    return json({ error: 'not_found' }, 404);
  },
};
