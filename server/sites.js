// Sites: the assistant can build a website, not only an app. A site is one of three styles
// (app showcase / store / posts), it lives on this worker at /s/<slug>/ and its owner gets an
// admin page with the username and password he set when it was created.
//   POST /site/create          { name, style, adminUser, adminPass }  (MT APK account)
//   GET  /s/<slug>/            the public page (and /p/<id> for one product or post)
//   GET  /s/<slug>/admin       the owner's page: login, edit, upload
//   POST /s/<slug>/api/login   { user, pass } -> { token }
//   GET  /s/<slug>/api/data    the site's content (owner token)
//   PUT  /s/<slug>/api/data    { data } (owner token)
//   POST /s/<slug>/api/upload  { name, type, data } -> { url } (owner token)
//   GET  /s/<slug>/f/<key>     an uploaded file
import { currentUser, hashPassword } from './accounts.js';
import { PLANS, SITE_LIMITS, AI_LIMITS, AI_DAILY, aiWindow } from './limits.js';

const STYLES = ['app', 'store', 'posts', 'files'];
const MAX_SITES = 10;          // per MT APK account
const MAX_DATA = 400000;       // characters of site content
const MAX_UPLOAD = 2 * 1024 * 1024;
/* a shared file is the point of the files style: bigger than an icon, still inside a KV value */
/* one file must fit in a single KV value (25 MiB is Cloudflare's ceiling there) */
const SHARE_MAX = 25 * 1024 * 1024;
/* what one site may hold: the account's whole KV space is 1 GB, shared by every site */
const SHARE_TOTAL = 1000 * 1024 * 1024;
const SESSION_DAYS = 7;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const html = (body, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let ready = false;
async function schema(env) {
  if (ready) return;
  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS sites (slug TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, style TEXT NOT NULL, subdomain TEXT, ' +
    'admin_user TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, data TEXT NOT NULL, pages TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL)').run();
  try { await env.DB.prepare('ALTER TABLE sites ADD COLUMN pages TEXT').run(); } catch (e) { /* already there */ }
  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS site_sessions (token TEXT PRIMARY KEY, slug TEXT NOT NULL, expires INTEGER NOT NULL)').run();
  ready = true;
}

const AR = { 'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh',
  'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a',
  'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y', 'ى': 'a',
  'ة': 'a', 'ء': '', 'ئ': 'e', 'ؤ': 'o', 'ﻻ': 'la' };

/** A site name as a subdomain: Arabic letters become latin, everything else is dropped. */
function slugify(name) {
  let out = '';
  for (const ch of String(name || '').toLowerCase()) {
    if (/[a-z0-9]/.test(ch)) out += ch;
    else if (AR[ch] !== undefined) out += AR[ch];
    else if (/[\s_\-.]/.test(ch)) out += '-';
  }
  out = out.replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 28);
  if (out.length < 3) out = 'site-' + random(3).slice(0, 5);
  return out.replace(/^-+/, '') || 'site';
}

/** The account's Cloudflare Pages credentials, when they are set on the worker. */
const pagesReady = (env) => !!(env.CF_TOKEN && env.CF_ACCOUNT);
const cf = (env, path, init) => fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT}${path}`,
  { ...init, headers: { authorization: `Bearer ${env.CF_TOKEN}`, ...(init && init.headers) } });


/* Cloudflare Pages wants an MD5 of every file in its manifest, and WebCrypto has no MD5. */
function md5(text) {
  const bytes = new TextEncoder().encode(text);
  const K = [], S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  const len = bytes.length, words = [];
  for (let i = 0; i < len; i++) words[i >> 2] = (words[i >> 2] || 0) | (bytes[i] << ((i % 4) * 8));
  words[len >> 2] = (words[len >> 2] || 0) | (0x80 << ((len % 4) * 8));
  const total = (((len + 8) >> 6) + 1) * 16;
  for (let i = 0; i < total; i++) words[i] = words[i] | 0;
  words[total - 2] = (len * 8) | 0;
  let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
  for (let chunk = 0; chunk < total; chunk += 16) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + (words[chunk + g] | 0)) | 0;
      A = D; D = C; C = B;
      B = (B + ((F << S[(i >> 4) * 4 + (i % 4)]) | (F >>> (32 - S[(i >> 4) * 4 + (i % 4)])))) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  const hex4 = (n) => [0, 8, 16, 24].map((sh) => ((n >>> sh) & 0xff).toString(16).padStart(2, '0')).join('');
  return hex4(a0) + hex4(b0) + hex4(c0) + hex4(d0);
}

/** One Pages project per site, so every site has its own free <name>.pages.dev. */
async function pagesProject(env, base, exact) {
  for (let i = 0; i < (exact ? 1 : 6); i++) {
    const name = i === 0 ? base : `${base}-${i + 1}`;
    const r = await cf(env, '/pages/projects', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, production_branch: 'main' }),
    });
    if (r.ok) {
      // Cloudflare picks the real subdomain (it may add a suffix when the name is taken)
      const made = await r.json().catch(() => ({}));
      return { name, subdomain: (made.result && made.result.subdomain) || `${name}.pages.dev` };
    }
    const said = JSON.stringify(await r.json().catch(() => ({})));
    // only a name that is taken is worth another try
    if (!/already|exist|taken|duplicate|in use/i.test(said)) return null;
  }
  return null;
}

/** Base64 of a UTF-8 string, for the Pages asset API. */
function b64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(bin);
}

/**
 * Publishes the site's pages to its Pages project. Pages wants the files in its asset store
 * first (keyed by MD5), then a deployment that only lists the manifest.
 */
async function pagesDeploy(env, project, files) {
  const token = await cf(env, `/pages/projects/${project}/upload-token`);
  const jwt = token.ok ? (await token.json().catch(() => ({}))).result?.jwt : '';
  if (!jwt) return { ok: false, said: 'upload-token' };
  const items = files.map((f) => ({
    path: '/' + f.path, hash: md5(f.body), body: f.body, type: 'text/html; charset=utf-8',
  }));
  const assets = 'https://api.cloudflare.com/client/v4/pages/assets';
  const ask = await fetch(`${assets}/check-missing`, {
    method: 'POST', headers: { authorization: `Bearer ${jwt}`, 'content-type': 'application/json' },
    body: JSON.stringify({ hashes: items.map((i) => i.hash) }),
  });
  const missing = ask.ok ? ((await ask.json().catch(() => ({}))).result || []) : items.map((i) => i.hash);
  const need = new Set(missing.length ? missing : items.map((i) => i.hash));
  const todo = items.filter((i) => need.has(i.hash));
  if (todo.length) {
    const up = await fetch(`${assets}/upload`, {
      method: 'POST', headers: { authorization: `Bearer ${jwt}`, 'content-type': 'application/json' },
      body: JSON.stringify(todo.map((i) => ({ key: i.hash, value: b64(i.body), metadata: { contentType: i.type }, base64: true }))),
    });
    if (!up.ok) return { ok: false, said: 'upload ' + (await up.text().catch(() => '')).slice(0, 200) };
    await fetch(`${assets}/upsert-hashes`, {
      method: 'POST', headers: { authorization: `Bearer ${jwt}`, 'content-type': 'application/json' },
      body: JSON.stringify({ hashes: todo.map((i) => i.hash) }),
    });
  }
  const form = new FormData();
  form.append('manifest', JSON.stringify(Object.fromEntries(items.map((i) => [i.path, i.hash]))));
  form.append('branch', 'main');
  const r = await cf(env, `/pages/projects/${project}/deployments`, { method: 'POST', body: form });
  if (!r.ok) return { ok: false, said: (await r.text().catch(() => '')).slice(0, 200) };
  const made = await r.json().catch(() => ({}));
  const alias = ((made.result && made.result.aliases) || []).find((a) => a.endsWith('.pages.dev'));
  return { ok: true, url: alias ? 'https://' + alias : '' };
}

function blank(style, name) {
  return {
    name: name,
    tagline: style === 'store' ? 'منتجات مختارة، توصيل لكل المحافظات'
      : style === 'posts' ? 'منشورات قصيرة عن الشغل والحياة'
      : style === 'files' ? 'ارفع ملفك وخد لينك تحميل على طول' : 'تطبيق صغير، شغل كبير',
    icon: '', apk: '', version: '1.0', phone: '',
    features: [
      { t: 'سريع', d: 'بيفتح على طول من غير انتظار.' },
      { t: 'بسيط', d: 'كل حاجة على بعد دوسة.' },
      { t: 'خفيف', d: 'مش بياكل مساحة ولا بطارية.' },
      { t: 'بدون إعلانات', d: 'تجربة نضيفة من أولها.' }
    ],
    products: [], posts: [], files: []
  };
}


/* ------------------------------------------------------------------ files: upload, take a link */

const FILES_CSS = `
body{background:#07080c;color:#e9edf5}
.wrap.fl{max-width:760px}
.fl .top{background:#0d0f14;border-bottom:1px solid #1c2028;padding:14px 16px;margin:-20px -20px 0;border-radius:0}
.fl .top .hd{display:flex;align-items:center;gap:10px}
.fl .top .mark{width:38px;height:38px;border-radius:10px;background:rgba(225,29,72,.14);color:#E11D48;display:grid;place-items:center;overflow:hidden;flex:0 0 auto}
.fl .top .mark img{width:100%;height:100%;object-fit:cover}
.fl .top b{font-size:16px;color:#f4f6fa}
.fl .top .sub{font-size:11.5px;color:#8b93a3;margin-top:2px}
.fl .up{background:#12141a;border:1px solid #1f232c;border-radius:16px;padding:20px;margin-top:16px}
.fl .up .ttl{font-weight:800;font-size:18px;color:#f4f6fa;display:flex;align-items:center;gap:8px}
.fl .up .hint{color:#8b93a3;font-size:12.5px;margin-top:6px}
.fl .up input[type=file]{display:none}
.fl .up label.pick{display:block;margin-top:16px;border:1.5px dashed #3a2030;background:#0b0d12;border-radius:12px;padding:24px;text-align:center;color:#a8b0c0;cursor:pointer;font-size:13px}
.fl .up label.pick b{display:block;color:#E11D48;font-size:15px;margin-bottom:5px}
.fl .up button{width:100%;margin-top:14px;border:0;border-radius:12px;padding:14px;background:linear-gradient(135deg,#E11D48,#9f1239);color:#fff;font-weight:800;font-size:15px;cursor:pointer}
.fl .up button:disabled{opacity:.6}
.fl .out{margin-top:14px;display:none;background:#0b0d12;border:1px solid #2a1a24;border-radius:12px;padding:12px}
.fl .out a{display:block;word-break:break-all;color:#fb7185;font-size:12.5px;direction:ltr;text-align:left}
.fl .out .cp{margin-top:10px;width:100%;border:1px solid #2a1a24;background:#12141a;color:#e9edf5;border-radius:10px;padding:10px;font-size:12.5px;cursor:pointer}
.fl .card{background:#12141a;border:1px solid #1f232c;border-radius:16px;margin-top:16px;overflow:hidden}
.fl .card .ttl{font-weight:800;font-size:14px;color:#f4f6fa;padding:14px 16px;border-bottom:1px solid #1b1f27}
.fl .row{display:flex;gap:12px;align-items:center;padding:12px 16px;border-bottom:1px solid #171b22;text-decoration:none;color:inherit}
.fl .row:last-child{border-bottom:0}
.fl .row .th{width:40px;height:40px;border-radius:10px;background:rgba(225,29,72,.14);color:#f43f5e;display:grid;place-items:center;font-size:10px;font-weight:800;flex:0 0 auto;letter-spacing:.4px}
.fl .row .nm{min-width:0;flex:1}
.fl .row h3{font-size:13.5px;color:#f4f6fa;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fl .row .mt{font-size:11.5px;color:#8b93a3;margin-top:3px}
.fl .row .dl{flex:0 0 auto;background:#E11D48;color:#fff;font-size:12px;font-weight:700;border-radius:10px;padding:9px 15px;text-decoration:none}
.fl .empty{padding:18px 16px;color:#8b93a3;font-size:13px}
.fl .f1{background:#12141a;border:1px solid #1f232c;border-radius:16px;padding:22px;margin-top:16px}
.fl .f1 .ic{width:56px;height:56px;border-radius:12px;background:rgba(225,29,72,.14);color:#f43f5e;display:grid;place-items:center;font-size:12px;font-weight:800;margin-bottom:14px}
.fl .f1 .nm{font-size:17px;font-weight:800;color:#f4f6fa;word-break:break-all}
.fl .f1 .meta{font-size:12.5px;color:#8b93a3;margin-top:8px;line-height:1.7}
.fl .f1 .dl{display:block;margin-top:20px;text-align:center;border-radius:12px;padding:15px;background:linear-gradient(135deg,#E11D48,#9f1239);color:#fff;font-weight:800;font-size:15px;text-decoration:none}
.fl .foot{margin:18px 0 8px;text-align:center;color:#6b7280;font-size:11px}
`;

const CLOUD = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.2 9.4 4.3 4.3 0 0 0 7 19h10.5z"/><path d="M12 12v5"/><path d="m9.5 14.5 2.5-2.5 2.5 2.5"/></svg>';

const filesBytes = (n) => n >= 1048576 ? (n / 1048576).toFixed(1) + ' ميجا' : n >= 1024 ? Math.round(n / 1024) + ' كيلو' : n + ' بايت';
const filesExt = (name) => { const m = String(name || '').match(/\.([a-z0-9]{1,5})$/i); return m ? m[1].toUpperCase() : 'FILE'; };

/** The front page: drop a file in, take a link out, and the files already there. */
function publicFiles(site, origin, prefix) {
  const d = site.data;
  const here = `${origin}/s/${site.slug}`;
  return head(d.name || 'ملفات', FILES_CSS) +
    `<div class="wrap fl"><div class="top"><div class="hd">` +
    `<div class="mark">${d.icon ? `<img src="${esc(asset(d.icon, origin))}" alt="">` : CLOUD}</div>` +
    `<div><b>${esc(d.name || 'ملفات')}</b><div class="sub">${esc(d.tagline || '')}</div></div></div></div>` +
    `<div class="up"><div class="ttl">${CLOUD} ارفع ملفك</div><div class="hint">أي ملف لحد ٢٥ ميجا. هتاخد لينك تحميل جاهز في ثانية.</div>` +
    `<label class="pick" for="f"><b>اختار ملف من جهازك</b><span id="nm">لسه مفيش ملف مختار</span></label>` +
    `<input type="file" id="f"><button type="button" id="b">ارفع وخد اللينك</button>` +
    `<div class="out" id="o"><a id="lk" href="#"></a><button type="button" class="cp" id="cp">انسخ اللينك</button></div></div>` +
    `<div class="card"><div class="ttl">الملفات المرفوعة</div><div id="l"><div class="empty">بيتحمّل…</div></div></div>` +
    foot(site.slug, origin) + `</div>` +
    `<script>(function(){var API=${JSON.stringify(here)};var f=document.getElementById('f'),b=document.getElementById('b'),o=document.getElementById('o'),lk=document.getElementById('lk'),nm=document.getElementById('nm'),l=document.getElementById('l');` +
    `function size(n){return n>=1048576?(n/1048576).toFixed(1)+' ميجا':n>=1024?Math.round(n/1024)+' كيلو':n+' بايت'}` +
    `function ext(n){return String(n||'').split('.').pop().slice(0,4).toUpperCase()}` +
    `function load(){fetch(API+'/api/files').then(function(r){return r.json()}).then(function(d){if(!d.files||!d.files.length){l.innerHTML='<div class="empty">مفيش ملفات لسه. ارفع أول واحد.</div>';return}` +
    `l.innerHTML=d.files.map(function(x){return '<div class="row"><div class="th">'+ext(x.name)+'</div><div class="nm"><h3>'+x.name.replace(/[<>&"]/g,'')+'</h3><div class="mt">'+size(x.size)+' · '+new Date(x.created).toLocaleDateString('ar-EG')+'</div></div><a class="dl" href="'+API+'/p/'+x.id+'">تحميل</a></div>'}).join('')})}` +
    `f.onchange=function(){nm.textContent=f.files[0]?f.files[0].name+' · '+size(f.files[0].size):'لسه مفيش ملف مختار'};` +
    `b.onclick=function(){var file=f.files[0];if(!file){alert('اختار ملف الأول');return}b.disabled=true;b.textContent='بيرفع…';var r=new FileReader();r.onload=function(){` +
    `fetch(API+'/api/share',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:file.name,type:file.type,data:String(r.result).split(',')[1]})}).then(function(x){return x.json()}).then(function(d){` +
    `b.disabled=false;b.textContent='ارفع وخد اللينك';if(!d.url){alert(d.message||'الرفع فشل');return}o.style.display='block';lk.href=d.url;lk.textContent=d.url;load()}).catch(function(){b.disabled=false;b.textContent='ارفع وخد اللينك';alert('الرفع فشل')})};r.readAsDataURL(file)};` +
    `document.getElementById('cp').onclick=function(){var t=lk.textContent;if(navigator.clipboard)navigator.clipboard.writeText(t);this.textContent='اتنسخ'};load()})();</script></body></html>`;
}

/** One file: what it is, how big, and the button that takes it. */
function publicFile(site, id, origin) {
  const d = site.data;
  const f = (d.files || []).find((x) => x && x.id === id);
  const top = `<div class="wrap fl"><div class="top"><div class="hd">` +
    `<div class="mark">${d.icon ? `<img src="${esc(asset(d.icon, origin))}" alt="">` : CLOUD}</div>` +
    `<div><b>${esc(d.name || 'ملفات')}</b><div class="sub">${esc(d.tagline || '')}</div></div></div></div>`;
  if (!f) return head(d.name || 'ملفات', FILES_CSS) + top + `<div class="card"><div class="empty">الملف ده مش موجود.</div></div>` + foot(site.slug, origin) + `</div></body></html>`;
  return head(d.name || 'ملفات', FILES_CSS) + top +
    `<div class="f1"><div class="ic">${esc(filesExt(f.name))}</div><div class="nm">${esc(f.name)}</div>` +
    `<div class="meta">${filesBytes(f.size || 0)} · ${esc(filesExt(f.name))}${f.type ? ' · ' + esc(f.type) : ''}<br>اترفع في ${new Date(f.created || Date.now()).toLocaleDateString('ar-EG')}</div>` +
    `<a class="dl" href="${origin}/s/${site.slug}/d/${esc(f.id)}" download>تحميل الملف</a></div>` +
    `<div class="card"><div class="ttl">باقي الملفات</div><a class="row" href="${origin}/s/${site.slug}/"><div class="th">ALL</div><div class="nm"><h3>كل الملفات على الموقع</h3><div class="mt">ارجع للصفحة الرئيسية</div></div></a></div>` +
    foot(site.slug, origin) + `</div></body></html>`;
}

/* ------------------------------------------------------------------ shared look */

const CSS = `
:root{--bg:#07080c;--card:#101218;--line:#22252d;--ink:#fff;--ink2:#c9d1dc;--muted:#8a93a1;--brand:#E11D48;--accent:#3B82F6}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{background:var(--bg);color:var(--ink);font-family:Tajawal,"Segoe UI",Tahoma,system-ui,sans-serif;direction:rtl;-webkit-font-smoothing:antialiased;line-height:1.6}
a{color:inherit;text-decoration:none}
img{max-width:100%;display:block}
.wrap{max-width:760px;margin:0 auto;padding:0 16px 48px}
.mono{font-family:"JetBrains Mono",ui-monospace,monospace;direction:ltr;unicode-bidi:isolate}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:14px;padding:13px 18px;font:inherit;font-weight:800;cursor:pointer}
.btn-brand{background:linear-gradient(95deg,var(--brand),#BE123C);color:#fff;box-shadow:0 14px 30px -12px var(--brand)}
.btn-ghost{background:#12141a;border:1px solid var(--line);color:var(--ink2)}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px}
.muted{color:var(--muted)}
.hd{display:flex;align-items:center;gap:10px;padding:16px 0 10px}
.hd .mark{width:34px;height:34px;border-radius:11px;background:linear-gradient(140deg,var(--brand),#7f1d3a);display:grid;place-items:center;font-weight:800;color:#fff;font-size:15px;overflow:hidden}
.hd .mark img{width:100%;height:100%;object-fit:cover}
.hd b{font-size:16px}
.hd .sub{font-size:11px;color:var(--muted);margin-top:-2px}
.empty{padding:26px 16px;text-align:center;color:var(--muted);font-size:13px;border:1px dashed var(--line);border-radius:16px}
.foot{margin-top:36px;padding-top:14px;border-top:1px solid var(--line);font-size:11px;color:#5f6877;display:flex;gap:8px;align-items:center}
.foot a{color:#8a93a1}
`;

/* ------------------------------------------------------------------ public pages */

function asset(src, origin) {
  const v = String(src || '');
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : (origin || '') + v;
}

function head(title, style) {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>` +
    `<meta name="theme-color" content="#07080c"><style>${CSS}${style || ''}</style></head><body>`;
}
const foot = (slug, origin) => `<div class="foot"><span>صُنع بـ MT APK</span><span>·</span>` +
  `<a href="${origin}/s/${slug}/admin">لوحة المالك</a></div>`;

const APP_CSS = `
.hero{text-align:center;padding:26px 0 8px}
.hero .icon{width:96px;height:96px;margin:0 auto;border-radius:28px;background:linear-gradient(150deg,#FF3D6B,#9F1239 65%,#4C0519);display:grid;place-items:center;font-size:40px;font-weight:800;box-shadow:0 20px 44px -14px rgba(225,29,72,.6);overflow:hidden}
.hero .icon img{width:100%;height:100%;object-fit:cover}
.hero h1{font-size:32px;margin:16px 0 4px;letter-spacing:-.6px}
.hero p{margin:0;color:var(--ink2)}
.hero .cta{display:block;margin:18px auto 6px;max-width:360px}
.hero .ver{font-size:11px;color:#7c8595}
.shots{display:flex;gap:10px;overflow-x:auto;padding:18px 0 4px;scrollbar-width:none}
.shots img{width:150px;border-radius:16px;border:1px solid var(--line);flex:0 0 auto}
.feats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}
.feat{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:13px}
.feat b{display:block;font-size:14px}
.feat p{margin:3px 0 0;font-size:12px;color:var(--muted)}
@media(max-width:380px){.feats{grid-template-columns:1fr}}
`;

function publicApp(site, origin) {
  const d = site.data;
  const icon = d.icon ? `<img src="${esc(asset(d.icon, origin))}" alt="">` : esc((d.name || 'م')[0]);
  const dl = d.apk ? `<a class="btn btn-brand cta" href="${esc(d.apk)}">حمّل التطبيق</a>` : '';
  const shots = (d.screens || []).filter(Boolean).map((s) => `<img src="${esc(asset(s, origin))}" alt="">`).join('');
  const feats = (d.features || []).filter((f) => f && f.t)
    .map((f) => `<div class="feat"><b>${esc(f.t)}</b><p>${esc(f.d || '')}</p></div>`).join('');
  return head(d.name || 'موقع', APP_CSS) +
    `<div class="wrap"><div class="hero"><div class="icon">${icon}</div>` +
    `<h1>${esc(d.name || 'موقع')}</h1><p>${esc(d.tagline || '')}</p>${dl}` +
    `<div class="ver mono">${esc(d.version ? 'v' + d.version : '')}</div></div>` +
    (shots ? `<div class="shots">${shots}</div>` : '') +
    (feats ? `<div class="feats">${feats}</div>` : '') +
    foot(site.slug, origin) + `</div></body></html>`;
}

const STORE_CSS = `
.st .hd .mark{background:linear-gradient(140deg,#F59E0B,#92400E)}
.st .top{background:linear-gradient(170deg,#1c1409,#07080c);border-bottom:1px solid #1e1a14;margin:0 -16px;padding:0 16px 14px}
.st .top .tag{font-size:12px;color:#b9a893;margin-top:-4px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
.prod{background:#121010;border:1px solid #241f1a;border-radius:16px;overflow:hidden}
.prod .ph{height:130px;background:linear-gradient(150deg,#2a2118,#171310);display:grid;place-items:center;font-size:28px;color:#e8c79a}
.prod .ph img{width:100%;height:100%;object-fit:cover}
.prod .in{padding:9px 10px 11px}
.prod b{font-size:13px;display:block;line-height:1.35}
.prod .pr{display:flex;align-items:baseline;gap:6px;margin-top:5px}
.prod .pr i{font-style:normal;font-family:ui-monospace,monospace;color:#FBBF24;font-size:14px}
.prod .pr s{color:#6f675c;font-size:11px}
.pdp{display:grid;gap:14px}
.pdp .big{border-radius:18px;overflow:hidden;background:linear-gradient(160deg,#3a2c1d,#1a140e);display:grid;place-items:center;height:280px;font-size:56px;color:#f3d3a4}
.pdp h1{font-size:24px;margin:0}
.pdp .price{font-size:22px;color:#FBBF24;font-family:ui-monospace,monospace}
.pdp p{color:#b3a795;font-size:14px}
.bar{position:sticky;bottom:0;background:rgba(10,9,8,.96);border-top:1px solid #221e19;padding:10px 0;display:flex;gap:8px}
.bar .btn{flex:1}
.cartrow{display:flex;gap:10px;align-items:center;padding:10px;border:1px solid #221e19;border-radius:14px;background:#111010;margin-bottom:8px}
.cartrow img{width:54px;height:54px;border-radius:10px;object-fit:cover}
.cartrow b{font-size:13px}
.cartrow .q{margin-inline-start:auto;display:flex;align-items:center;gap:8px;font-family:ui-monospace,monospace}
.cartrow .q button{width:24px;height:24px;border-radius:7px;border:1px solid #2a241d;background:#191512;color:#e9e3d9;font-size:14px;cursor:pointer}
.sum{display:flex;justify-content:space-between;padding:10px 0;border-top:1px dashed #2a241d;margin-top:8px;font-size:15px}
`;

function publicStore(site, origin, prefix) {
  const d = site.data;
  const items = (d.products || []).filter((p) => p && p.name);
  const cards = items.map((p) => `<a class="prod" href="${prefix}/p/${esc(p.id)}/">` +
    `<div class="ph">${p.image ? `<img src="${esc(asset(p.image, origin))}" alt="">` : '🛍'}</div>` +
    `<div class="in"><b>${esc(p.name)}</b><div class="pr"><i>${esc(p.price || 0)}</i><span class="muted">ج.م</span>` +
    `${p.old ? `<s>${esc(p.old)}</s>` : ''}</div></div></a>`).join('');
  return head(d.name || 'متجر', STORE_CSS) +
    `<div class="wrap st"><div class="top"><div class="hd">` +
    `<div class="mark">${d.icon ? `<img src="${esc(asset(d.icon, origin))}" alt="">` : esc((d.name || 'م')[0])}</div>` +
    `<div><b>${esc(d.name || 'متجر')}</b><div class="sub">${esc(d.tagline || '')}</div></div></div></div>` +
    (items.length ? `<div class="grid">${cards}</div>` : `<div class="empty" style="margin-top:16px">المتجر لسه فاضي. صاحبه هيضيف منتجات من لوحة المالك.</div>`) +
    foot(site.slug, origin) + `</div></body></html>`;
}

function publicProduct(site, id, origin, prefix) {
  const d = site.data;
  const p = (d.products || []).find((x) => x && x.id === id);
  if (!p) return null;
  const wa = d.phone ? `<a class="btn btn-brand" href="https://wa.me/${esc(String(d.phone).replace(/[^\d]/g, ''))}?text=${encodeURIComponent('عايز أطلب: ' + p.name)}">اطلب على واتساب</a>` : '';
  return head(p.name, STORE_CSS) +
    `<div class="wrap st"><div class="hd"><a class="mark" href="${prefix}/">‹</a><div><b>${esc(d.name || '')}</b><div class="sub">${esc(d.tagline || '')}</div></div></div>` +
    `<div class="pdp"><div class="big">${p.image ? `<img src="${esc(asset(p.image, origin))}" alt="">` : '🛍'}</div>` +
    `<div><h1>${esc(p.name)}</h1><div class="price">${esc(p.price || 0)} ج.م ${p.old ? `<s style="font-size:14px;color:#6f675c">${esc(p.old)}</s>` : ''}</div>` +
    (p.tag ? `<span class="muted" style="font-size:12px">${esc(p.tag)}</span>` : '') +
    `<p>${esc(p.desc || '')}</p></div></div>` +
    `<div class="bar">${wa || `<button class="btn btn-ghost" onclick="alert('المتجر مش حاطط رقم واتساب للطلب')">اطلب</button>`}</div>` +
    foot(site.slug, origin) + `</div></body></html>`;
}

const POSTS_CSS = `
.po .hd .mark{background:linear-gradient(140deg,#38BDF8,#0369A1)}
.po .top{background:linear-gradient(170deg,#0b2430,#07080c);margin:0 -16px;padding:0 16px 16px;border-bottom:1px solid #15212a}
.feat{display:block;margin-top:14px;border-radius:18px;overflow:hidden;position:relative;background:linear-gradient(160deg,#123244,#08131b)}
.feat img{width:100%;height:190px;object-fit:cover}
.feat .in{padding:12px 14px 14px}
.feat .cat{font-size:10px;color:#7dd3fc;background:rgba(56,189,248,.14);border:1px solid rgba(56,189,248,.3);border-radius:6px;padding:2px 7px}
.feat h2{margin:8px 0 4px;font-size:19px;line-height:1.4}
.row{display:flex;gap:11px;padding:12px 0;border-bottom:1px solid #131a21}
.row .th{width:72px;height:66px;border-radius:12px;background:linear-gradient(150deg,#1c3a2e,#0a1712);flex:0 0 auto;overflow:hidden;display:grid;place-items:center;color:#7dd3fc}
.row .th img{width:100%;height:100%;object-fit:cover}
.row h3{margin:0 0 4px;font-size:14px;line-height:1.4}
.row .mt{font-size:11px;color:#7c8797}
.art h1{font-size:24px;line-height:1.4;margin:14px 0 8px}
.art .who{font-size:12px;color:#8a93a1;margin-bottom:14px}
.art p{font-size:15px;color:#b3c0d0;line-height:1.9;margin:0 0 12px;white-space:pre-wrap}
.art .cover{border-radius:18px;overflow:hidden;background:#0e1a22}
.art .cover img{width:100%;max-height:260px;object-fit:cover}
`;

function publicPosts(site, origin, prefix) {
  const d = site.data;
  const posts = (d.posts || []).filter((p) => p && p.title);
  const first = posts[0];
  const rest = posts.slice(1);
  const featured = first ? `<a class="feat" href="${prefix}/p/${esc(first.id)}/">` +
    (first.cover ? `<img src="${esc(asset(first.cover, origin))}" alt="">` : '') +
    `<div class="in"><span class="cat">${esc(first.cat || 'منشور')}</span><h2>${esc(first.title)}</h2>` +
    `<div class="mt muted" style="font-size:11px">${esc(first.date || '')}</div></div></a>` : '';
  const rows = rest.map((p) => `<a class="row" href="${prefix}/p/${esc(p.id)}/">` +
    `<div class="th">${p.cover ? `<img src="${esc(asset(p.cover, origin))}" alt="">` : '✎'}</div>` +
    `<div><h3>${esc(p.title)}</h3><div class="mt">${esc(p.cat || '')}${p.date ? ' · ' + esc(p.date) : ''}</div></div></a>`).join('');
  return head(d.name || 'منشورات', POSTS_CSS) +
    `<div class="wrap po"><div class="top"><div class="hd">` +
    `<div class="mark">${d.icon ? `<img src="${esc(asset(d.icon, origin))}" alt="">` : esc((d.name || 'س')[0])}</div>` +
    `<div><b>${esc(d.name || 'منشورات')}</b><div class="sub">${esc(d.tagline || '')}</div></div></div></div>` +
    (posts.length ? featured + rows : `<div class="empty" style="margin-top:16px">مفيش منشورات لسه. صاحب الموقع هيكتب من لوحة المالك.</div>`) +
    foot(site.slug, origin) + `</div></body></html>`;
}

function publicPost(site, id, origin, prefix) {
  const d = site.data;
  const p = (d.posts || []).find((x) => x && x.id === id);
  if (!p) return null;
  return head(p.title, POSTS_CSS) +
    `<div class="wrap po art"><div class="hd"><a class="mark" href="${prefix}/">‹</a><div><b>${esc(d.name || '')}</b></div></div>` +
    (p.cover ? `<div class="cover"><img src="${esc(asset(p.cover, origin))}" alt=""></div>` : '') +
    `<h1>${esc(p.title)}</h1><div class="who">${esc(p.cat || '')}${p.date ? ' · ' + esc(p.date) : ''}</div>` +
    `<p>${esc(p.body || '')}</p>` + foot(site.slug, origin) + `</div></body></html>`;
}

function publicPage(site, origin, prefix) {
  const base = origin || '', pre = prefix || '';
  return site.style === 'store' ? publicStore(site, base, pre)
    : site.style === 'posts' ? publicPosts(site, base, pre)
    : site.style === 'files' ? publicFiles(site, base, pre) : publicApp(site, base, pre);
}

/** Every file of a site: its front page and one page for each product or post. */
function siteFiles(site, origin) {
  const files = [{ path: 'index.html', body: publicPage(site, origin, '') }];
  const items = site.style === 'store' ? site.data.products || [] : site.style === 'posts' ? site.data.posts || [] : [];
  for (const item of items) {
    if (!item || !item.id) continue;
    const page = site.style === 'store' ? publicProduct(site, item.id, origin, '') : publicPost(site, item.id, origin, '');
    if (page) files.push({ path: `p/${item.id}/index.html`, body: page });
  }
  return files;
}

/* ------------------------------------------------------------------ the owner's page */

const ADMIN_CSS = `
body{background:#0a0b0e}
.top{position:sticky;top:0;z-index:5;background:rgba(10,11,14,.96);border-bottom:1px solid #1b1e25;backdrop-filter:blur(8px)}
.top .in{max-width:760px;margin:0 auto;display:flex;align-items:center;gap:10px;padding:12px 16px}
.top b{font-size:14px}
.top .sub{font-size:10px;color:var(--muted);margin-top:-3px}
.top .out{margin-inline-start:auto;font-size:12px;color:var(--muted);background:#12141a;border:1px solid var(--line);border-radius:10px;padding:6px 10px;cursor:pointer}
.box{max-width:760px;margin:0 auto;padding:16px 16px 60px}
.field{margin-bottom:12px}
.field label{display:block;font-size:11px;color:var(--muted);margin-bottom:5px}
input,textarea,select{width:100%;background:#080a0e;border:1px solid #24272f;border-radius:11px;padding:11px 12px;color:var(--ink);font:inherit;font-size:14px}
textarea{min-height:110px;line-height:1.7;resize:vertical}
input:focus,textarea:focus{outline:none;border-color:#3a3f4b}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.up{display:flex;gap:10px;align-items:center}
.up img{width:54px;height:54px;border-radius:12px;object-fit:cover;border:1px solid var(--line)}
.up label.btn{cursor:pointer}
.save{position:sticky;bottom:0;background:linear-gradient(180deg,transparent,#0a0b0e 40%);padding:14px 0 18px;display:flex;gap:10px}
.save .btn{flex:1}
.item{border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:10px;background:var(--card)}
.item .hd2{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.item .hd2 b{font-size:14px}
.item .del{margin-inline-start:auto;color:#f87171;font-size:12px;background:none;border:0;cursor:pointer}
.login{max-width:380px;margin:10vh auto 0;padding:22px}
.login h1{font-size:22px;margin:0 0 4px}
.login p{margin:0 0 18px;font-size:12px;color:var(--muted)}
.err{color:#f87171;font-size:12px;min-height:18px;margin-top:8px}
.hint{font-size:11px;color:#6f7887;margin-top:6px}
`;

function adminPage(site) {
  const cfg = { slug: site.slug, style: site.style, name: site.name, user: site.admin_user };
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(site.name)} · لوحة المالك</title>` +
    `<meta name="theme-color" content="#0a0b0e"><style>${CSS}${ADMIN_CSS}</style></head><body>` +
    `<div class="top"><div class="in"><div class="mark" style="width:30px;height:30px;border-radius:10px;background:linear-gradient(140deg,#E11D48,#7f1d3a);display:grid;place-items:center;font-weight:800">${esc((site.name || 'م')[0])}</div>` +
    `<div><b>${esc(site.name)}</b><div class="sub">لوحة المالك</div></div>` +
    `<a class="out" href="/s/${site.slug}/" target="_blank">الموقع ↗</a>` +
    `<button class="out" id="out" hidden>خروج</button></div></div>` +
    `<div id="login" class="box"><div class="card login"><h1>دخول المالك</h1>` +
    `<p>اسم المستخدم وكلمة المرور اللي حددتهم وقت إنشاء الموقع.</p>` +
    `<div class="field"><label>اسم المستخدم</label><input id="u" autocomplete="username" value=""></div>` +
    `<div class="field"><label>كلمة المرور</label><input id="p" type="password" autocomplete="current-password"></div>` +
    `<button class="btn btn-brand" id="go" style="width:100%">دخول</button><div class="err" id="e"></div></div></div>` +
    `<div id="app" class="box" hidden><div id="form"></div>` +
    `<div class="save"><button class="btn btn-brand" id="save">حفظ ونشر</button></div>` +
    `<div class="hint">التعديل بيظهر على الموقع فورًا بعد الحفظ.</div></div>` +
    `<script>var SITE=${JSON.stringify(cfg)};</script>` +
    `<script>${ADMIN_JS}</script></body></html>`;
}

const ADMIN_JS = `
var T = localStorage.getItem('mt_site_' + SITE.slug) || '';
var data = null, el = function (id) { return document.getElementById(id); };
function api(method, path, body) {
  return fetch(path, { method: method, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + T },
    body: body ? JSON.stringify(body) : undefined }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, d: d }; });
  });
}
function show(on) {
  el('login').hidden = !!on; el('app').hidden = !on; el('out').hidden = !on;
}
function start() {
  if (!T) return show(false);
  api('GET', '/s/' + SITE.slug + '/api/data').then(function (r) {
    if (!r.ok) { T = ''; localStorage.removeItem('mt_site_' + SITE.slug); return show(false); }
    data = r.d.data; show(true); render();
  });
}
el('go').onclick = function () {
  el('e').textContent = '';
  api('POST', '/s/' + SITE.slug + '/api/login', { user: el('u').value, pass: el('p').value }).then(function (r) {
    if (!r.ok) { el('e').textContent = r.d.message || 'الدخول مش صح'; return; }
    T = r.d.token; localStorage.setItem('mt_site_' + SITE.slug, T); start();
  });
};
el('out').onclick = function () { T = ''; localStorage.removeItem('mt_site_' + SITE.slug); show(false); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
  return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
function field(label, id, value, ph) {
  return '<div class="field"><label>' + label + '</label><input id="' + id + '" value="' + esc(value || '') + '" placeholder="' + esc(ph || '') + '"></div>';
}
function area(label, id, value) {
  return '<div class="field"><label>' + label + '</label><textarea id="' + id + '">' + esc(value || '') + '</textarea></div>';
}
function pick(label, id, value) {
  return '<div class="field"><label>' + label + '</label><div class="up">' +
    '<img id="' + id + '_i" src="' + esc(value || '') + '" style="' + (value ? '' : 'visibility:hidden') + '">' +
    '<label class="btn btn-ghost" style="font-size:12px;padding:9px 12px">ارفع صورة<input type="file" accept="image/*" hidden data-up="' + id + '"></label></div></div>';
}
function render() {
  var d = data, h = '';
  h += field('اسم الموقع', 'name', d.name);
  h += field('سطر تحت الاسم', 'tagline', d.tagline);
  if (SITE.style === 'app') {
    h += pick('أيقونة التطبيق', 'icon', d.icon);
    h += '<div class="row2">' + field('رابط ملف APK', 'apk', d.apk, 'https://…/app.apk') + field('الإصدار', 'version', d.version) + '</div>';
    h += '<div class="card item"><div class="hd2"><b>المميزات</b></div>';
    (d.features || []).forEach(function (f, i) {
      h += '<div class="row2">' + field('عنوان', 'ft' + i, f.t) + field('سطر', 'fd' + i, f.d) + '</div>';
    });
    h += '</div>';
  }
  if (SITE.style === 'store') {
    h += pick('لوجو المتجر', 'icon', d.icon);
    h += field('رقم واتساب للطلب', 'phone', d.phone, '2010…');
    h += '<div class="card item"><div class="hd2"><b>المنتجات</b><button class="del" style="color:#60a5fa" onclick="addProduct()">+ منتج</button></div><div id="list"></div></div>';
  }
  if (SITE.style === 'posts') {
    h += pick('لوجو المجلة', 'icon', d.icon);
    h += '<div class="card item"><div class="hd2"><b>المنشورات</b><button class="del" style="color:#60a5fa" onclick="addPost()">+ منشور</button></div><div id="list"></div></div>';
  }
  if (SITE.style === 'files') {
    h += pick('لوجو الموقع', 'icon', d.icon);
    h += '<div class="card item"><div class="hd2"><b>الملفات</b><span class="muted" style="font-size:12px">' + filesBytes((d.files || []).reduce(function (n, f) { return n + (f.size || 0); }, 0)) + ' من ٢٠٠ ميجا</span></div><div id="list"></div></div>';
  }
  el('form').innerHTML = h;
  if (SITE.style === 'store') paintProducts();
  if (SITE.style === 'posts') paintPosts();
  if (SITE.style === 'files') paintFiles();
  [].forEach.call(document.querySelectorAll('[data-up]'), function (inp) {
    inp.onchange = function () { upload(inp.files[0], inp.getAttribute('data-up')); };
  });
}
function upload(file, id) {
  if (!file) return;
  if (file.size > 2000000) { alert('الصورة كبيرة. خليها أقل من 2 ميجا.'); return; }
  var r = new FileReader();
  r.onload = function () {
    api('POST', '/s/' + SITE.slug + '/api/upload', { name: file.name, type: file.type, data: String(r.result).split(',')[1] })
      .then(function (res) {
        if (!res.ok) { alert(res.d.message || 'الرفع فشل'); return; }
        if (id === 'icon') { data.icon = res.d.url; var img = el('icon_i'); img.src = res.d.url; img.style.visibility = 'visible'; }
        else if (id.indexOf('pimg:') === 0) { var p = find(data.products, id.slice(5)); p.image = res.d.url; paintProducts(); }
        else if (id.indexOf('cov:') === 0) { var q = find(data.posts, id.slice(4)); q.cover = res.d.url; paintPosts(); }
      });
  };
  r.readAsDataURL(file);
}
function find(list, id) { for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i]; return {}; }
function uid() { return Math.random().toString(36).slice(2, 9); }
function addProduct() { data.products.push({ id: uid(), name: 'منتج جديد', price: 0, old: '', tag: '', desc: '', image: '' }); paintProducts(); }
function addPost() { data.posts.unshift({ id: uid(), title: 'منشور جديد', cat: '', date: new Date().toISOString().slice(0, 10), body: '', cover: '' }); paintPosts(); }
function paintProducts() {
  el('list').innerHTML = (data.products || []).map(function (p, i) {
    return '<div class="item"><div class="hd2"><b>' + esc(p.name || 'منتج') + '</b><button class="del" onclick="delItem(\\'products\\',' + i + ')">حذف</button></div>' +
      field('الاسم', 'pn' + i, p.name) + '<div class="row2">' + field('السعر', 'pp' + i, p.price) + field('قبل الخصم', 'po' + i, p.old) + '</div>' +
      field('شارة', 'pt' + i, p.tag, 'جديد / خصم 20%') + area('الوصف', 'pd' + i, p.desc) +
      pick('صورة المنتج', 'pimg:' + p.id, p.image) + '</div>';
  }).join('') || '<div class="muted" style="font-size:12px">مفيش منتجات لسه.</div>';
  [].forEach.call(document.querySelectorAll('[data-up]'), function (inp) { inp.onchange = function () { upload(inp.files[0], inp.getAttribute('data-up')); }; });
}
function paintPosts() {
  el('list').innerHTML = (data.posts || []).map(function (p, i) {
    return '<div class="item"><div class="hd2"><b>' + esc(p.title || 'منشور') + '</b><button class="del" onclick="delItem(\\'posts\\',' + i + ')">حذف</button></div>' +
      field('العنوان', 'ptt' + i, p.title) + '<div class="row2">' + field('القسم', 'pc' + i, p.cat) + field('التاريخ', 'pdt' + i, p.date) + '</div>' +
      area('النص', 'pb' + i, p.body) + pick('صورة الغلاف', 'cov:' + p.id, p.cover) + '</div>';
  }).join('') || '<div class="muted" style="font-size:12px">مفيش منشورات لسه.</div>';
  [].forEach.call(document.querySelectorAll('[data-up]'), function (inp) { inp.onchange = function () { upload(inp.files[0], inp.getAttribute('data-up')); }; });
}
function paintFiles() {
  var total = 0;
  el('list').innerHTML = (data.files || []).map(function (f, i) {
    total += f.size || 0;
    return '<div class="item"><div class="hd2"><b>' + esc(f.name || 'ملف') + '</b><button class="del" onclick="delItem(\'files\',' + i + ')">حذف</button></div>' +
      '<div class="muted" style="font-size:12px">' + filesBytes(f.size || 0) + ' · ' + new Date(f.created).toLocaleDateString('ar-EG') + '</div></div>';
  }).join('') || '<div class="muted" style="font-size:12px">مفيش ملفات لسه. الزوار هيرفعوا من الصفحة.</div>';
}
function filesBytes(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' ميجا' : n >= 1024 ? Math.round(n / 1024) + ' كيلو' : (n || 0) + ' بايت'; }
function delItem(kind, i) { data[kind].splice(i, 1); if (kind === 'products') paintProducts(); else if (kind === 'files') paintFiles(); else paintPosts(); }
function collect() {
  data.name = el('name').value.trim();
  data.tagline = el('tagline').value.trim();
  if (SITE.style === 'app') {
    data.apk = el('apk').value.trim(); data.version = el('version').value.trim();
    (data.features || []).forEach(function (f, i) { if (el('ft' + i)) { f.t = el('ft' + i).value; f.d = el('fd' + i).value; } });
  }
  if (SITE.style === 'store') {
    data.phone = el('phone').value.trim();
    (data.products || []).forEach(function (p, i) {
      if (!el('pn' + i)) return;
      p.name = el('pn' + i).value; p.price = el('pp' + i).value; p.old = el('po' + i).value;
      p.tag = el('pt' + i).value; p.desc = el('pd' + i).value;
    });
  }
  if (SITE.style === 'posts') {
    (data.posts || []).forEach(function (p, i) {
      if (!el('ptt' + i)) return;
      p.title = el('ptt' + i).value; p.cat = el('pc' + i).value; p.date = el('pdt' + i).value; p.body = el('pb' + i).value;
    });
  }
  return data;
}
el('save').onclick = function () {
  api('PUT', '/s/' + SITE.slug + '/api/data', { data: collect() }).then(function (r) {
    if (!r.ok) { alert(r.d.message || 'الحفظ فشل'); return; }
    el('save').textContent = 'اتحفظ ✓';
    setTimeout(function () { el('save').textContent = 'حفظ ونشر'; }, 1800);
  });
};
start();
`;

/** How many sites this account may keep right now. null means no cap (the MT APK admin). */
export async function siteLimit(env, me) {
  if (me.admin) return null;
  const m = await env.DB.prepare('SELECT plan, started, expires FROM members WHERE username = ?').bind(me.username).first();
  const active = !!(m && PLANS[m.plan] && m.expires > Date.now());
  return { max: active ? SITE_LIMITS[m.plan] : SITE_LIMITS.free, active, since: active ? m.started : 0 };
}

/* ------------------------------------------------------------------ routes */

async function owner(env, slug, request) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const row = await env.DB.prepare('SELECT slug FROM site_sessions WHERE token = ? AND expires > ?').bind(token, Date.now()).first();
  return row && row.slug === slug ? row : null;
}

async function createSite(request, env, me, limit) {
  const body = await request.json().catch(() => ({}));
  const name = String(body.name || '').trim().slice(0, 60);
  const style = String(body.style || '');
  const user = String(body.adminUser || 'admin').trim() || 'admin';
  const pass = String(body.adminPass || '');
  const domain = String(body.domain || '').trim().toLowerCase();
  if (name.length < 2) return json({ error: 'bad_name', message: 'اسم الموقع قصير' }, 400);
  if (!STYLES.includes(style)) return json({ error: 'bad_style', message: 'اختار ستايل من التلاتة' }, 400);
  if (!/^[a-zA-Z0-9_.]{3,20}$/.test(user)) return json({ error: 'bad_user', message: 'اسم المستخدم ٣–٢٠ حرف إنجليزي أو رقم' }, 400);
  if (pass.length < 6 || pass.length > 100) return json({ error: 'bad_pass', message: 'كلمة المرور ٦ أحرف على الأقل' }, 400);
  if (domain && !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(domain)) {
    return json({ error: 'bad_domain', message: 'اسم الدومين ٣–٤٠ حرف: حروف إنجليزي صغيرة وأرقام وشرطات، ويبدأ وينتهي بحرف أو رقم' }, 400);
  }
  await schema(env);
  // free sites count for the life of the account, paid ones since the plan was activated.
  // limit === null means no cap at all (the MT APK admin), the same as apps and the assistant.
  const unlimited = limit === null;
  const max = unlimited ? Infinity : (limit && Number.isInteger(limit.max) ? limit.max : MAX_SITES);
  const count = limit && limit.since
    ? await env.DB.prepare('SELECT COUNT(*) AS n FROM sites WHERE owner = ? AND created >= ?').bind(me.username, limit.since).first()
    : await env.DB.prepare('SELECT COUNT(*) AS n FROM sites WHERE owner = ?').bind(me.username).first();
  if (!unlimited && count.n >= max) {
    return json({ error: 'site_limit', message: `خطتك الحالية بتسمح بـ ${max} مواقع. امسح موقع قديم أو رقّي الخطة.`, max }, 429);
  }
  // a domain the user typed is used exactly; a name alone gets one made from it, with a number if taken
  let slug = '';
  if (domain) {
    const used = await env.DB.prepare('SELECT 1 FROM sites WHERE slug = ?').bind(domain).first();
    if (used) return json({ error: 'domain_taken', message: 'الدومين ده مستخدم عندك بالفعل. اختار اسم تاني.' }, 409);
    slug = domain;
  } else {
    const base = slugify(name);
    for (let i = 0; i < 6 && !slug; i++) {
      const candidate = i === 0 ? base : `${base}-${i + 1}`;
      const taken = await env.DB.prepare('SELECT 1 FROM sites WHERE slug = ?').bind(candidate).first();
      if (!taken) slug = candidate;
    }
    if (!slug) return json({ error: 'busy', message: 'جرّب تاني بعد لحظة' }, 503);
  }
  const project = pagesReady(env) ? await pagesProject(env, slug, !!domain) : null;
  if (domain && pagesReady(env) && !project) {
    return json({ error: 'domain_busy', message: 'الدومين ده محجوز. جرّب اسم تاني.' }, 409);
  }
  const salt = random(16);
  const data = blank(style, name);
  await env.DB.prepare(
    'INSERT INTO sites (slug, owner, name, style, admin_user, salt, hash, data, pages, subdomain, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(slug, me.username, name, style, user, salt, await hashPassword(pass, salt), JSON.stringify(data), project ? project.name : null, project ? project.subdomain : null, Date.now(), Date.now()).run();
  const here = new URL(request.url).origin;
  const row = { slug, style, name, admin_user: user, data };
  const published = project ? await pagesDeploy(env, project.name, siteFiles(row, here)) : null;
  const url = project && published && published.ok ? `https://${project.subdomain}` : `${here}/s/${slug}/`;
  return json({ slug, url, admin: `${here}/s/${slug}/admin`, style, name, subdomain: !!(project && published && published.ok) });
}

/**
 * One update, taken from the update counter the app server keeps: a day for a paid plan, a week for the
 * free one. Renaming a site costs one, like updating an app; building an app is a separate counter, so a
 * day that has spent every update still has its builds.
 */
async function claimAssistant(env, me) {
  if (me.is_admin) return { ok: true };
  const m = await env.DB.prepare('SELECT plan, expires FROM members WHERE username = ?').bind(me.username).first();
  const active = !!(m && PLANS[m.plan] && m.expires > Date.now());
  const win = aiWindow(Date.now(), active);
  const limit = active ? AI_DAILY[m.plan] : AI_LIMITS.free;
  await env.DB.prepare('INSERT OR IGNORE INTO ai_uses (username, week, builds, updates) VALUES (?1, ?2, 0, 0)')
    .bind(me.username, win.key).run();
  const counted = active ? 'updates < ?3' : 'builds + updates < ?3';
  const took = await env.DB.prepare(
    `UPDATE ai_uses SET updates = updates + 1 WHERE username = ?1 AND week = ?2 AND ${counted}`)
    .bind(me.username, win.key, limit).run();
  if (took.meta.changes !== 1) {
    return {
      ok: false,
      message: active
        ? `خلصت حصتك من تعديل التطبيقات النهاردة (${limit} من ${limit}). حصة الإنشاء متاحة لوحدها، وحصة التعديل بتتجدد بكرة.`
        : `خلصت حصتك من المساعد هذا الأسبوع (${limit} من ${limit}).`,
    };
  }
  return { ok: true };
}

/** The name on the site changes; the link it lives on never does. */
async function renameSite(request, env, me, slug) {
  const body = await request.json().catch(() => ({}));
  const name = String(body.name || '').trim().slice(0, 60);
  if (name.length < 2) return json({ error: 'bad_name', message: 'الاسم قصير' }, 400);
  await schema(env);
  const site = await env.DB.prepare('SELECT * FROM sites WHERE slug = ?').bind(slug).first();
  if (!site) return json({ error: 'not_found' }, 404);
  if (site.owner !== me.username && !me.is_admin) return json({ error: 'forbidden' }, 403);
  const here = new URL(request.url).origin;
  const url = site.subdomain ? `https://${site.subdomain}` : `${here}/s/${slug}/`;
  if (site.name === name) return json({ ok: true, name, slug, url, unchanged: true });
  const claim = await claimAssistant(env, me);
  if (!claim.ok) return json({ error: 'ai_quota', message: claim.message }, 429);
  const data = JSON.parse(site.data || '{}');
  data.name = name;
  await env.DB.prepare('UPDATE sites SET name = ?, data = ?, updated = ? WHERE slug = ?')
    .bind(name, JSON.stringify(data), Date.now(), slug).run();
  if (site.pages && pagesReady(env)) {
    await pagesDeploy(env, site.pages, siteFiles({ ...site, data, name }, here));
  }
  return json({ ok: true, name, slug, url });
}

/** Takes the site off Cloudflare and out of the account: the subdomain stops answering. */
async function deleteSite(env, me, slug) {
  if (!/^[a-z0-9-]{2,40}$/.test(slug)) return json({ error: 'bad_slug' }, 400);
  await schema(env);
  const site = await env.DB.prepare('SELECT slug, owner, pages FROM sites WHERE slug = ?').bind(slug).first();
  if (!site) return json({ error: 'not_found' }, 404);
  if (site.owner !== me.username && !me.is_admin) return json({ error: 'forbidden' }, 403);
  let removed = false;
  if (site.pages && pagesReady(env)) {
    const r = await cf(env, '/pages/projects/' + encodeURIComponent(site.pages), { method: 'DELETE' });
    removed = r.ok;
  }
  await env.DB.prepare('DELETE FROM sites WHERE slug = ?').bind(slug).run();
  return json({ ok: true, removed });
}

export async function sites(request, env, path, limit) {
  const url = new URL(request.url);
  const method = request.method;

  if (path === '/site/create') {
    if (method !== 'POST') return json({ error: 'method' }, 405);
    const me = await currentUser(request, env);
    if (!me) return json({ error: 'login' }, 401);
    try {
      return await createSite(request, env, me, limit);
    } catch (e) {
      return json({ error: 'server', message: 'الموقع ماتعملش. جرّب تاني بعد شوية، ولو فضل بيفشل جرّب اسم تاني.' }, 500);
    }
  }

  if (path === '/sites/mine') {
    if (method !== 'GET') return json({ error: 'method' }, 405);
    const me = await currentUser(request, env);
    if (!me) return json({ error: 'login' }, 401);
    await schema(env);
    const rows = await env.DB.prepare('SELECT slug, name, style, pages, subdomain, created FROM sites WHERE owner = ? ORDER BY created DESC')
      .bind(me.username).all();
    const here = url.origin;
    return json({
      sites: (rows.results || []).map((r) => ({
        slug: r.slug, name: r.name, style: r.style, created: r.created,
        url: r.subdomain ? `https://${r.subdomain}` : r.pages ? `https://${r.pages}.pages.dev` : `${here}/s/${r.slug}/`,
        admin: `${here}/s/${r.slug}/admin`,
      })),
    });
  }
  const rename = path.match(/^\/sites\/([a-z0-9-]{2,40})\/rename$/);
  if (rename) {
    if (method !== 'POST') return json({ error: 'method' }, 405);
    const me = await currentUser(request, env);
    if (!me) return json({ error: 'login' }, 401);
    return renameSite(request, env, me, rename[1]);
  }
  if (path.startsWith('/sites/')) {
    if (method !== 'DELETE') return json({ error: 'method' }, 405);
    const me = await currentUser(request, env);
    if (!me) return json({ error: 'login' }, 401);
    return deleteSite(env, me, path.slice('/sites/'.length));
  }

  const m = path.match(/^\/s\/([a-z0-9-]{2,40})(?:\/(.*))?$/);
  if (!m) return json({ error: 'not_found' }, 404);
  const [, slug, rest = ''] = m;
  await schema(env);
  const site = await env.DB.prepare('SELECT * FROM sites WHERE slug = ?').bind(slug).first();
  if (!site) return html(head('مش موجود') + '<div class="wrap"><div class="empty" style="margin-top:40px">الموقع ده مش موجود.</div></div></body></html>', 404);
  site.data = JSON.parse(site.data || '{}');

  if (rest === '' || rest === '/') {
    if (method !== 'GET') return json({ error: 'method' }, 405);
    return html(publicPage(site, url.origin, `/s/${slug}`));
  }
  const item = rest.match(/^p\/([a-zA-Z0-9_-]{1,24})\/?$/);
  if (item && method === 'GET') {
    const page = site.style === 'store' ? publicProduct(site, item[1], url.origin, `/s/${slug}`)
      : site.style === 'posts' ? publicPost(site, item[1], url.origin, `/s/${slug}`)
      : site.style === 'files' ? publicFile(site, item[1], url.origin) : null;
    return page ? html(page) : html(head('مش موجود') + '<div class="wrap"><div class="empty" style="margin-top:40px">الصفحة مش موجودة.</div></div></body></html>', 404);
  }
  if (rest === 'admin') return method === 'GET' ? html(adminPage(site)) : json({ error: 'method' }, 405);

  if (rest === 'api/files' && method === 'GET') {
    const files = (site.data.files || []).map((f) => ({ id: f.id, name: f.name, size: f.size, type: f.type, created: f.created }));
    return json({ files, total: files.reduce((n, f) => n + (f.size || 0), 0) });
  }
  if (rest === 'api/share' && method === 'POST') {
    if (site.style !== 'files') return json({ error: 'not_files' }, 400);
    const body = await request.json().catch(() => ({}));
    const raw = String(body.data || '');
    if (!raw) return json({ error: 'bad_request', message: 'مفيش ملف مرفوع' }, 400);
    let bytes;
    try { bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)); } catch (e) { return json({ error: 'bad_request' }, 400); }
    if (!bytes.byteLength) return json({ error: 'bad_request', message: 'الملف فاضي' }, 400);
    if (bytes.byteLength > SHARE_MAX) return json({ error: 'too_big', message: 'الملف أكبر من ٢٥ ميجا' }, 413);
    const used = (site.data.files || []).reduce((n, f) => n + (f.size || 0), 0);
    if (used + bytes.byteLength > SHARE_TOTAL) return json({ error: 'full', message: 'مساحة الموقع امتلت. صاحبه لازم يمسح ملفات.' }, 413);
    const name = String(body.name || 'file').slice(0, 120).replace(/[\\/]/g, '-');
    const type = String(body.type || 'application/octet-stream').slice(0, 100);
    const id = random(8);
    await env.APPS.put(`share:${slug}:${id}`, bytes, { metadata: { type, name, size: bytes.byteLength } });
    site.data.files = [{ id, name, size: bytes.byteLength, type, created: Date.now() }].concat(site.data.files || []).slice(0, 200);
    await env.DB.prepare('UPDATE sites SET data = ?, updated = ? WHERE slug = ?').bind(JSON.stringify(site.data), Date.now(), slug).run();
    return json({ id, url: `${url.origin}/s/${slug}/p/${id}`, name, size: bytes.byteLength });
  }
  const dl = rest.match(/^d\/([0-9a-f]{16})$/);
  if (dl && method === 'GET') {
    const got = await env.APPS.getWithMetadata(`share:${slug}:${dl[1]}`, 'arrayBuffer');
    if (!got || !got.value) return json({ error: 'not_found' }, 404);
    const meta = got.metadata || {};
    return new Response(got.value, {
      headers: {
        'content-type': meta.type || 'application/octet-stream',
        'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(meta.name || 'file')}`,
        'cache-control': 'public, max-age=31536000, immutable',
      },
    });
  }

  if (rest === 'api/login' && method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const user = String(body.user || '');
    const pass = String(body.pass || '');
    const ok = user === site.admin_user && pass.length <= 100 &&
      (await hashPassword(pass, site.salt)) === site.hash;
    if (!ok) return json({ error: 'login', message: 'اسم المستخدم أو كلمة المرور مش صح' }, 401);
    const token = random(32);
    await env.DB.prepare('INSERT INTO site_sessions (token, slug, expires) VALUES (?, ?, ?)')
      .bind(token, slug, Date.now() + SESSION_DAYS * 86400000).run();
    return json({ token, name: site.name });
  }

  if (rest === 'api/data') {
    const mine = await owner(env, slug, request);
    if (!mine) return json({ error: 'login' }, 401);
    if (method === 'GET') return json({ data: site.data, style: site.style, name: site.name });
    if (method !== 'PUT') return json({ error: 'method' }, 405);
    const body = await request.json().catch(() => ({}));
    const data = body.data && typeof body.data === 'object' ? body.data : null;
    if (!data) return json({ error: 'bad_request' }, 400);
    const text = JSON.stringify(data);
    if (text.length > MAX_DATA) return json({ error: 'too_big', message: 'المحتوى كبير أوي' }, 413);
    if (site.style === 'files') {
      const kept = new Set((data.files || []).map((f) => f.id));
      for (const old of (site.data.files || [])) if (!kept.has(old.id)) await env.APPS.delete(`share:${slug}:${old.id}`);
    }
    await env.DB.prepare('UPDATE sites SET data = ?, name = ?, updated = ? WHERE slug = ?')
      .bind(text, String(data.name || site.name).slice(0, 60), Date.now(), slug).run();
    if (site.pages) {
      const fresh = { ...site, data, name: String(data.name || site.name) };
      await pagesDeploy(env, site.pages, siteFiles(fresh, new URL(request.url).origin));
    }
    return json({ ok: true });
  }

  if (rest === 'api/upload' && method === 'POST') {
    const mine = await owner(env, slug, request);
    if (!mine) return json({ error: 'login' }, 401);
    const body = await request.json().catch(() => ({}));
    const raw = String(body.data || '');
    if (!raw) return json({ error: 'bad_request' }, 400);
    const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
    if (bytes.byteLength > MAX_UPLOAD) return json({ error: 'too_big', message: 'الصورة أكبر من ٢ ميجا' }, 413);
    const type = /^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(String(body.type || '')) ? String(body.type) : 'image/jpeg';
    const key = random(8);
    await env.APPS.put(`site:${slug}:${key}`, bytes, { metadata: { type } });
    return json({ url: `/s/${slug}/f/${key}` });
  }

  const file = rest.match(/^f\/([0-9a-f]{16})$/);
  if (file && method === 'GET') {
    const got = await env.APPS.getWithMetadata(`site:${slug}:${file[1]}`, 'arrayBuffer');
    if (!got || !got.value) return json({ error: 'not_found' }, 404);
    return new Response(got.value, {
      headers: {
        'content-type': (got.metadata && got.metadata.type) || 'image/jpeg',
        'cache-control': 'public, max-age=31536000, immutable',
      },
    });
  }

  return json({ error: 'not_found' }, 404);
}

export { publicPage, publicFile, adminPage, blank };
