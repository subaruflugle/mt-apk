// Entry point: subscriptions and one-account-per-device, in front of index.js (cloud save) and worker.js.
// Plans are activated by the admin after payment; limits are enforced here, not only in the app.
import base from './index.js';
import { sites, siteLimit } from './sites.js';

import { PLANS, FREE_LIMIT, SITE_LIMITS, AI_LIMITS, AI_DAILY, aiWindow } from './limits.js';
export { PLANS, SITE_LIMITS, AI_LIMITS, AI_DAILY };
// The app on the phone must be at least this version code; an older one is refused on every call
// until it updates. It is the version code of the release published with this server code.
export const MIN_VERSION_CODE = 18;
const DOWNLOAD = 'https://github.com/subaruflugle/mt-apk/releases/latest';
const UPDATE_MESSAGE = 'هذا الإصدار من MT APK قديم. حدّث التطبيق عشان تكمل.';
// The assistant that builds apps. GLM 4.7 Flash wrote the most complete single-file app in testing
// (a full game, its own styles and script, no outside requests) and follows the chosen colour and
// splash, and its 131k context leaves room for a whole existing project when it rewrites one.
export const AI_MODEL = '@cf/zai-org/glm-4.7-flash';
const AI_TOKENS = 9000;
const AI_DESIGN_TOKENS = 9000;
const AI_DESIGN_DAY = 60;
const AI_MAX_IDEA = 1500;
const AI_MAX_CODE = 260000;
const AI_MAX_FILE = 40000; // characters of an attached text file the app can carry
const AI_REFUSAL = 'رفض:';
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
    path.startsWith('/sync/') || path.startsWith('/ai/') || path.startsWith('/site/') ||
    path.startsWith('/sites/') || path === '/install' ||
    (path.startsWith('/p/') && method !== 'GET');
}

export function normalizePhone(input) {
  let p = String(input || '').replace(/[\s\-()]/g, '').replace(/^00/, '+');
  if (/^01\d{9}$/.test(p)) p = '+2' + p; // Egyptian mobile without the country code
  if (/^\d/.test(p)) p = '+' + p;
  return /^\+[1-9]\d{7,14}$/.test(p) ? p : null;
}

/** Midnight UTC of the day `now` falls in: the same boundary the assistant counts by. */
export function dayStart(now) {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

async function status(env, me) {
  const m = await env.DB.prepare('SELECT plan, started, expires FROM members WHERE username = ?').bind(me.username).first();
  const active = !!(m && PLANS[m.plan] && m.expires > Date.now());
  // a paid plan's apps start again every midnight UTC; free ones count for the life of the account
  const row = active
    ? await env.DB.prepare('SELECT COUNT(*) AS n FROM builds WHERE username = ? AND paid = 1 AND created >= ?')
        .bind(me.username, dayStart(Date.now())).first()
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

/* ---------------- the assistant: builds and rewrites apps ---------------- */

/** The week runs from Monday 00:00 UTC; the answer says when it resets. */
export function aiWeek(now) {
  const d = new Date(now);
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - sinceMonday);
  const key = new Date(monday).toISOString().slice(0, 10);
  return { key, resets: monday + 7 * 86400000 };
}

/**
 * The assistant's allowance. A paid plan keeps two counters, each with the plan's daily number and each
 * starting again at midnight UTC: one for building a new app and one for updating an app. The free plan
 * stays one counter a week, and only building spends it.
 */
async function aiQuota(env, me) {
  const m = await env.DB.prepare('SELECT plan, expires FROM members WHERE username = ?').bind(me.username).first();
  const active = !!(m && PLANS[m.plan] && m.expires > Date.now());
  const plan = active ? m.plan : 'free';
  const win = aiWindow(Date.now(), active);
  const row = await env.DB.prepare('SELECT builds, updates FROM ai_uses WHERE username = ? AND week = ?')
    .bind(me.username, win.key).first();
  const builds = row ? row.builds : 0;
  const updates = row ? row.updates : 0;
  const limit = me.admin ? null : active ? AI_DAILY[plan] : AI_LIMITS.free;
  // a paid plan counts building and updating apart, so one running out never spends the other
  const split = !me.admin && active;
  const left = (used) => (limit === null ? null : Math.max(0, limit - used));
  return {
    plan, limit, builds, updates, used: builds + updates, resets: win.resets,
    week: win.key, daily: win.daily, admin: !!me.admin, split,
    buildsLimit: limit, updatesLimit: limit,
    buildsLeft: split ? left(builds) : left(builds + updates),
    updatesLeft: split ? left(updates) : 0,
  };
}

/** Takes one place from the counter `kind` belongs to, or says why not. */
async function aiClaim(env, me, kind) {
  const quota = await aiQuota(env, me);
  if (quota.admin) return { ok: true, quota };
  if (kind === 'update' && quota.plan === 'free') return { ok: false, error: 'ai_update_sub', quota };
  const column = kind === 'update' ? 'updates' : 'builds';
  if (quota.split ? quota[column] >= quota.limit : quota.used >= quota.limit) {
    return { ok: false, error: 'ai_quota', kind, quota };
  }
  await env.DB.prepare('INSERT OR IGNORE INTO ai_uses (username, week, builds, updates) VALUES (?1, ?2, 0, 0)')
    .bind(me.username, quota.week).run();
  // one statement, so two requests at once cannot both take the last place
  const counted = quota.split ? `${column} < ?3` : 'builds + updates < ?3';
  const took = await env.DB.prepare(
    `UPDATE ai_uses SET ${column} = ${column} + 1 WHERE username = ?1 AND week = ?2 AND ${counted}`)
    .bind(me.username, quota.week, quota.limit).run();
  if (took.meta.changes !== 1) return { ok: false, error: 'ai_quota', kind, quota: await aiQuota(env, me) };
  return { ok: true, quota: await aiQuota(env, me) };
}

async function aiGiveBack(env, me, kind) {
  const column = kind === 'update' ? 'updates' : 'builds';
  // the same row the claim took from: a day for a paid plan, a week for the free one
  const quota = await aiQuota(env, me);
  await env.DB.prepare(
    `UPDATE ai_uses SET ${column} = MAX(0, ${column} - 1) WHERE username = ?1 AND week = ?2`)
    .bind(me.username, quota.week).run();
}

const AI_RULES = `أنت داخل تطبيق MT APK، ومهمتك الوحيدة بناء وتعديل تطبيقات وألعاب ويب.

لو طلب المستخدم مش طلب بناء أو تعديل تطبيق أو لعبة (سؤال عام، محادثة، نصيحة، كتابة، ترجمة، كود لغير تطبيق)، ارد بجملة واحدة بالعربي تبدأ بـ «${AI_REFUSAL}» وتقول إنك بتبني تطبيقات وألعاب بس. متكتبش كود في الحالة دي.

لو الطلب تطبيق أو لعبة جديدة، اكتب التطبيق كامل في ملف HTML واحد:
- كل CSS و JavaScript جوّه الملف. ممنوع أي مكتبة أو خط أو صورة أو ملف من الإنترنت، وممنوع أي طلب شبكة.
- عربي و RTL ومناسب للموبايل، ويشتغل من غير إنترنت.
- نفّذ كل الميزات المطلوبة فعليًا وبشكل كامل، مش هيكل فاضي ولا أزرار من غير وظيفة.
- استخدم اسم التطبيق واللون والصلاحيات اللي المستخدم اختارها.
- لو شاشة البداية متحركة: ابدأ بمشهد افتتاحي متحرك قصير يختفي لوحده بعد ثانية أو اتنين.
- اخرج ملف HTML واحد كامل فقط، من <!DOCTYPE html> لـ </html>، بدون أي شرح وبدون علامات \`\`\`.

لو الطلب تعديل على تطبيق موجود: خد الكود الحالي وطبّق التعديل المطلوب، ورجّع الملف كامل بعد التعديل (مش جزء منه ولا فرق).
- حافظ على كل الميزات اللي في الكود القديم إلا اللي المستخدم طلب تغييرها.
- نفس القواعد: ملف واحد كامل، بدون أي حاجة من الإنترنت، من <!DOCTYPE html> لـ </html>.`;

const AI_DESIGN_RULES = `أنت داخل تطبيق MT APK، ومهمتك كتابة التطبيق كامل قبل ما المستخدم يوافق على بنائه، عشان يشوفه ويجرّبه الأول.

لو الطلب مش تطبيق أو لعبة (سؤال عام، محادثة، نصيحة، كتابة، ترجمة، كود لغير تطبيق)، ارد بجملة واحدة تبدأ بـ «${AI_REFUSAL}» وتقول إنك بتبني تطبيقات وألعاب بس. متكتبش كود في الحالة دي.

اكتب التطبيق كامل في ملف HTML واحد:
- كل CSS و JavaScript جوّه الملف. ممنوع أي مكتبة أو خط أو صورة أو ملف من الإنترنت، وممنوع أي طلب شبكة.
- عربي و RTL ومناسب للموبايل، ويشتغل من غير إنترنت.
- نفّذ كل الميزات المطلوبة فعليًا وبشكل كامل، مش هيكل فاضي ولا أزرار من غير وظيفة.
- استخدم اسم التطبيق واللون والصلاحيات والمقاس اللي المستخدم اختارها.
- قسّم التطبيق شاشات: كل شاشة <section class="screen" data-title="اسم الشاشة">، ومفيش غير شاشة واحدة ظاهرة في أي وقت (الباقي display:none)، ودالة عامة mtScreen(i) بتظهر الشاشة رقم i. أول شاشة هي اللي تظهر في الأول، وأزرار التطبيق نفسها تبدّل الشاشات عن طريق mtScreen.
- لو المستخدم رفع صورة هتلاقيها في الكود باسم __PHOTO__ جوه src، استخدمها كأيقونة أو صورة في الشاشة اللي تناسبها، وسيب العلامة __PHOTO__ زي ما هي متغيّرهاش.
- لو شاشة البداية متحركة: ابدأ بمشهد افتتاحي متحرك قصير يختفي لوحده بعد ثانية أو اتنين.
- اخرج ملف HTML واحد كامل فقط، من <!DOCTYPE html> لـ </html>، بدون أي شرح وبدون علامات \`\`\`.

لو الطلب تعديل على تطبيق أو تصميم موجود: خد الكود اللي معاك، طبّق التعديل المطلوب، ورجّع الملف كامل بعد التعديل، وحافظ على كل الميزات اللي فيه إلا اللي المستخدم طلب تغييرها.`;

/** What he attached to the chat: text and data he wants inside the app. */
function aiAttached(file) {
  if (!file || !file.text) return '';
  return `\n\nملف رفعه المستخدم (${file.name}):\n${file.text}\n\nاستخدم محتوى الملف ده جوه التطبيق في المكان اللي يناسبه (بيانات، نصوص، قوائم، إعدادات)، من غير أي طلب من الإنترنت.`;
}

function aiMessages(mode, idea, answers, code, design, file) {
  const said = Object.keys(answers || {})
    .filter((k) => answers[k] !== '' && answers[k] !== null && answers[k] !== undefined)
    .map((k) => `${k}: ${answers[k]}`).join('\n');
  if (mode === 'update') {
    return [
      { role: 'system', content: AI_RULES },
      { role: 'user', content: `التعديل المطلوب: ${idea}\n\nالإجابات:\n${said || '(مفيش)'}${aiAttached(file)}\n\nالكود الحالي:\n${code}` },
    ];
  }
  return [
    { role: 'system', content: AI_RULES },
    { role: 'user', content: `الفكرة: ${idea}\n\nالإجابات:\n${said || '(مفيش)'}${aiAttached(file)}${design ? `\n\nالتصميم المعتمد:\n${design}` : ''}` },
  ];
}

function aiDesignMessages(idea, answers, design, code, file) {
  const said = Object.keys(answers || {})
    .filter((k) => answers[k] !== '' && answers[k] !== null && answers[k] !== undefined)
    .map((k) => `${k}: ${answers[k]}`).join('\n');
  return [
    { role: 'system', content: AI_DESIGN_RULES },
    { role: 'user', content: `الفكرة: ${idea}\n\nالإجابات:\n${said || '(مفيش)'}${aiAttached(file)}${(code || design) ? `\n\nالكود الحالي:\n${code || design}` : ''}` },
  ];
}

/** Design rounds do not touch the plan's builds, so he can keep changing his mind; the day is capped. */
async function aiDesignCap(env, me) {
  if (me.admin) return { ok: true };
  const day = new Date().toISOString().slice(0, 10);
  await env.DB.prepare('INSERT OR IGNORE INTO ai_design (username, day, calls) VALUES (?1, ?2, 0)')
    .bind(me.username, day).run();
  const took = await env.DB.prepare('UPDATE ai_design SET calls = calls + 1 WHERE username = ?1 AND day = ?2 AND calls < ?3')
    .bind(me.username, day, AI_DESIGN_DAY).run();
  return { ok: took.meta.changes === 1 };
}

/**
 * The model streams chat chunks, each carrying its own metadata: this keeps only the text, so a phone
 * on a weak connection gets the app itself (a few KB) instead of a megabyte of JSON. It also takes
 * the place back when the answer was a refusal or got cut off before the end of the file.
 */
function aiStream(stream, onEnd) {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';
  let text = '';
  return stream.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true });
      let cut;
      while ((cut = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, cut).trim();
        buffer = buffer.slice(cut + 1);
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        let piece = '';
        try {
          const obj = JSON.parse(payload);
          piece = (obj.choices && obj.choices[0] && obj.choices[0].delta && obj.choices[0].delta.content) || obj.response || '';
        } catch (e) {
          continue;
        }
        if (piece) {
          text += piece;
          controller.enqueue(encoder.encode(piece));
        }
      }
    },
    flush() {
      try { onEnd(text); } catch (e) { /* the answer already went out */ }
    },
  }));
}

async function aiGenerate(request, env, me) {
  const body = await request.json().catch(() => ({}));
  const idea = String(body.idea || '').trim().slice(0, AI_MAX_IDEA);
  const mode = body.mode === 'update' ? 'update' : body.mode === 'design' ? 'design' : 'build';
  const answers = body.answers && typeof body.answers === 'object' ? body.answers : {};
  const code = typeof body.code === 'string' ? body.code.slice(0, AI_MAX_CODE) : '';
  const design = typeof body.design === 'string' ? body.design.slice(0, AI_MAX_CODE) : '';
  const file = body.file && typeof body.file === 'object'
    ? { name: String(body.file.name || 'file').slice(0, 120), text: String(body.file.text || '').slice(0, AI_MAX_FILE) }
    : null;
  if (!idea) return json({ error: 'bad_request' }, 400);
  if (mode === 'update' && !code) return json({ error: 'bad_request' }, 400);

  if (mode === 'design') {
    // The design round writes the whole app, so the user swipes through the real screens before
    // paying a build for it. It does not touch the plan's builds; the day is capped instead.
    const cap = await aiDesignCap(env, me);
    if (!cap.ok) return json({ error: 'ai_design_cap', message: 'عدّيت حد التعديلات النهاردة. كمّل بكرة أو ابني على اللي عندك.' }, 429);
    let preview;
    try {
      preview = await env.AI.run(AI_MODEL, { messages: aiDesignMessages(idea, answers, design, code, file), max_tokens: AI_DESIGN_TOKENS, stream: true });
    } catch (e) {
      return json({ error: 'ai_failed', message: 'المساعد مش قادر يشتغل دلوقتي. جرّب تاني بعد شوية.' }, 502);
    }
    return new Response(aiStream(preview), {
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-ai-mode': 'design' },
    });
  }

  // His own HTML file: nothing was written for it, so it does not spend the plan.
  const approved = typeof body.html === 'string' ? body.html.slice(0, AI_MAX_CODE) : '';
  const own = body.own === true && approved.length > 200 && /<\/html>/i.test(approved);
  if (own) {
    const q0 = await aiQuota(env, me);
    return new Response(approved, {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
        'x-ai-plan': q0.plan,
        'x-ai-limit': String(q0.limit === null ? '' : q0.limit),
        'x-ai-used': String(q0.used),
        'x-ai-resets': String(q0.resets),
        'x-ai-mode': mode,
        'x-ai-own': '1',
      },
    });
  }

  const claim = await aiClaim(env, me, mode);
  if (!claim.ok) {
    const q = claim.quota;
    const update = (claim.kind || mode) === 'update';
    // the refusal names the counter that ran out, so the one still full is not mistaken for it
    const message = claim.error === 'ai_update_sub'
      ? 'تعديل التطبيقات للمشتركين بس. اشترك من صفحة الاشتراكات عشان تعدّل تطبيقاتك.'
      : q.daily
        ? q.split
          ? update
            ? `خلصت حصتك من تعديل التطبيقات النهاردة (${q.updates} من ${q.updatesLimit}). الإنشاء لسه ${q.buildsLeft} من ${q.buildsLimit}، وحصة التعديل بتتجدد بكرة.`
            : `خلصت حصتك من إنشاء التطبيقات النهاردة (${q.builds} من ${q.buildsLimit}). التعديل لسه ${q.updatesLeft} من ${q.updatesLimit}، وحصة الإنشاء بتتجدد بكرة.`
          : `خلصت حصتك من المساعد النهاردة (${q.used} من ${q.limit}). الحصة بتتجدد بكرة.`
        : `خلصت حصتك من المساعد هذا الأسبوع (${q.used} من ${q.limit}). الحصة بتتجدد ${new Date(q.resets).toISOString().slice(0, 10)}.`;
    return json({ error: claim.error, message, quota: q }, claim.error === 'ai_quota' ? 429 : 402);
  }

  // The app he already saw and approved: the build charges the plan for it and hands it straight back,
  // so what he gets is exactly the screens he swiped through.
  if (approved.length > 200 && /<\/html>/i.test(approved)) {
    const qa = claim.quota;
    return new Response(approved, {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
        'x-ai-plan': qa.plan,
        'x-ai-limit': String(qa.limit === null ? '' : qa.limit),
        'x-ai-used': String(qa.used),
        'x-ai-resets': String(qa.resets),
        'x-ai-mode': mode,
      },
    });
  }

  let stream;
  try {
    stream = await env.AI.run(AI_MODEL, { messages: aiMessages(mode, idea, answers, code, design, file), max_tokens: AI_TOKENS, stream: true });
  } catch (e) {
    await aiGiveBack(env, me, mode);
    return json({ error: 'ai_failed', message: 'المساعد مش قادر يشتغل دلوقتي. جرّب تاني بعد شوية.' }, 502);
  }

  const q = claim.quota;
  const headers = {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
    'x-ai-plan': q.plan,
    'x-ai-limit': String(q.limit === null ? '' : q.limit),
    'x-ai-used': String(q.used),
    'x-ai-resets': String(q.resets),
    'x-ai-mode': mode,
  };
  return new Response(aiStream(stream, (text) => {
    const clean = text.trim();
    if (!clean || clean.startsWith(AI_REFUSAL) || !/<\/html>/i.test(clean)) {
      // a refusal or a cut-off answer is not an app: give the place back
      return aiGiveBack(env, me, mode);
    }
  }), { headers });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const method = request.method;

    if (fromBuilder(path, method) && !(Number(request.headers.get('x-app-version')) >= MIN_VERSION_CODE)) {
      return json({ error: 'update', minVersion: MIN_VERSION_CODE, url: DOWNLOAD, message: UPDATE_MESSAGE }, 426);
    }
    if (path === '/install' && method === 'POST') return install(request, env);
    // websites the assistant builds: /site/create from the app, /s/<slug>/ for the site itself
    if (path === '/site/create') {
      const me = await whoami(request, env);
      if (!me) return json({ error: 'login' }, 401);
      return sites(request, env, path, await siteLimit(env, me));
    }
    if (path === '/sites/mine' || path.startsWith('/sites/')) return sites(request, env, path);
    if (path.startsWith('/s/')) return sites(request, env, path);

    if (path === '/ai/quota' && method === 'GET') {
      const me = await whoami(request, env);
      if (!me) return json({ error: 'login' }, 401);
      return json(await aiQuota(env, me));
    }
    if (path === '/ai/generate' && method === 'POST') {
      const me = await whoami(request, env);
      if (!me) return json({ error: 'login' }, 401);
      return aiGenerate(request, env, me);
    }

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
        const since = s.active ? dayStart(Date.now()) : 0;
        const result = await env.DB.prepare(
          `INSERT OR IGNORE INTO builds (username, id, created, paid) SELECT ?1, ?2, ?3, ?5 ` +
          `WHERE (SELECT COUNT(*) FROM builds WHERE username = ?1 AND ${counted}) < ?6`)
          .bind(me.username, id, Date.now(), since, s.active ? 1 : 0, s.limit ?? 1000000000).run();
        if (result.meta.changes === 1) return json({ ok: true });
        // a paid plan gets its apps back tomorrow; the free ones are spent for good
        return json({
          error: 'quota',
          message: s.active
            ? `خلصت حصتك من إنشاء التطبيقات النهاردة (${s.used} من ${s.limit}). الحصة بتتجدد بكرة.`
            : `وصلت للحد الأقصى لإنشاء التطبيقات (${s.limit}). اشترك للمزيد.`,
        }, 402);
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
