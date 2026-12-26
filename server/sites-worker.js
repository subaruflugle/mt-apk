// The sites worker: one website per MT APK account, each on its own free <name>.pages.dev.
// It shares the app server's database and KV, so an MT APK login works here as it does there.
// Bindings: DB (D1), APPS (KV), CF_ACCOUNT (text), CF_TOKEN (secret, Pages:Edit).
import { sites, siteLimit } from './sites.js';
import { currentUser } from './accounts.js';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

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
    if (path === '/') return json({ ok: true, what: 'mt-apk-sites' });
    return json({ error: 'not_found' }, 404);
  },
};
