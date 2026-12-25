'use strict';
var $ = function (id) { return document.getElementById(id); };
var all = function (q, fn) { Array.prototype.forEach.call(document.querySelectorAll(q), fn); };
var raw = window.Android, bridge = null, boot = {};
if (raw) {
  // The native side hands its secret to this page once; the preview frame cannot get it.
  boot = JSON.parse(raw.info());
  bridge = {};
  ['saveSettings', 'build', 'api', 'signOut', 'sync', 'projects', 'deleteProject', 'install', 'save', 'device',
   'openUrl', 'projectHtml', 'saveDraft', 'loadDraft', 'whistle', 'ai'].forEach(function (name) {
    bridge[name] = function () { return raw[name].apply(raw, [boot.secret].concat([].slice.call(arguments))); };
  });
}

var T = {
  ar: {
    plans: 'الاشتراكات', freePlan: 'مجاني', plan_week: 'اشتراك أسبوعي', plan_month: 'اشتراك شهري', plan_year: 'اشتراك سنوي',
    short_week: 'أسبوعي', short_month: 'شهري', short_year: 'سنوي', cancelSub: 'إلغاء الاشتراك', current: 'اشتراكك الحالي',
    buildsUsed: 'التطبيقات المنشأة', expiresOn: 'ينتهي في', subOnly: 'هذه الميزة للمشتركين فقط',
    feat_builds: 'إنشاء {n} تطبيق', feat_update: 'تحديث تطبيقات HTML والمشاريع والتحديث التلقائي', feat_badge: 'شارة مميزة بجانب اسمك',
    freeFeat: 'المجاني: إنشاء 5 تطبيقات، بدون تحديثات',
    plansNote: 'اضغط على الباقة لمحادثة الأدمن على واتساب، وابعت له اسم المستخدم بعد الدفع ليفعّل اشتراكك. عند انتهاء الاشتراك تُلغى المزايا.',
    waMessage: 'مرحباً، أريد الاشتراك في الباقة ({plan}) بسعر {price}.\nاسم المستخدم: {user}',
    phone: 'رقم الهاتف', phoneLabel: 'الهاتف', bad_phone: 'اكتب رقم هاتف صحيح', device_used: 'هذا الجهاز عليه حساب بالفعل',
    phone_used: 'رقم الهاتف مستخدم في حساب آخر', err_sub: 'تحديث التطبيقات للمشتركين فقط',
    err_quota: 'وصلت للحد الأقصى لإنشاء التطبيقات، اشترك للمزيد',
    orientation: 'اتجاه الشاشة', portrait: 'طولي', landscape: 'عرضي', auto: 'تلقائي',
    addAds: 'إضافة إعلانات', addAdsHint: 'AdMob أو Start.io — للمشتركين فقط', adsAppId: 'معرّف التطبيق (App ID)',
    adsBanner: 'إعلان بانر', adsInter: 'إعلان بيني (ملء الشاشة)', adsRewarded: 'إعلان بمكافأة (يظهر عند استدعاء MTAds.showRewarded())',
    adsRewardedHint: 'في كود الصفحة: MTAds.showRewarded() ثم window.onMTReward = function(){ ... } لتعطي المكافأة',
    adsOn: 'مفعّل', adsTop: 'أعلى', adsBottom: 'أسفل', adsEvery: 'كل كم دقيقة (0 = عند الفتح فقط)',
    adsNote: 'المعرّفات من حسابك في AdMob أو Start.io. استخدم معرّفات حقيقية فقط عند النشر.',
    err_ads: 'بيانات الإعلانات ناقصة أو غير صحيحة (معرّف التطبيق وإعلان واحد على الأقل)',
    err_ads_sub: 'الإعلانات للمشتركين فقط', err_ads_missing: 'قالب الإعلانات غير موجود في هذا الإصدار',
    editorTitle: 'محرر HTML', editorSub: 'اكتب الكود وشاهد المعاينة', tabCode: 'الكود', tabPreview: 'المعاينة',
    openFile: 'فتح ملف', template: 'قالب', toApp: 'تجميع', code: 'الكود',
    login: 'تسجيل الدخول', signin: 'دخول', signup: 'إنشاء حساب جديد', register: 'إنشاء الحساب', haveAccount: 'عندي حساب',
    username: 'اسم المستخدم', password: 'كلمة المرور', account: 'الحساب', users: 'المستخدمون', logout: 'تسجيل الخروج',
    search: 'بحث بالاسم أو الهاتف أو الجهاز', devices: 'أجهزة بدون حساب', lastSeen: 'آخر ظهور', notRegistered: 'لم يسجل حساب', noDevices: 'لا توجد أجهزة بدون حساب',
    guide: 'دليل الاستخدام', guideSkip: 'تخطي', guideNext: 'التالي', guideDone: 'تم',
    assistant: 'المساعد', aiQuota: 'المتبقي لك هذا الأسبوع: {left} من {limit} (بناء {builds} · تعديل {updates}) · بيتجدد {date}',
    aiPrivacy: 'الروبوت بيرقص لما يلاقي موسيقى شغالة على الجهاز — مش بيسمع ولا بيسجل حاجة.',
    aiBuild: 'ابنِ التطبيق', aiIdeaPh: 'اكتب فكرتك: تطبيق أو لعبة، وإيه اللي عايزه فيها.',
    aiUpdateIdea: 'اكتب إيه اللي عايز تغيّره في المشروع ده.',
    aiAdmin: 'حساب الأدمن: المساعد مفتوح من غير حصة.', aiLoading: 'بجيب حصتك…',
    aiYou: 'سيبها عليك', aiNeedIdea: 'اكتب فكرتك الأول', aiNeedProject: 'اختار المشروع اللي عايز تعدّله',
    aiNoProjects: 'مفيش مشاريع لسه. اعمل تطبيق الأول.', aiFailed: 'المساعد مش قادر يبني دلوقتي، جرّب تاني.',
    aiRefused: 'المساعد بيبني تطبيقات وألعاب بس.', aiDefaultName: 'تطبيق المساعد',
    aiAds: 'الإعلانات محتاجة معرّفاتك: اكتبها تحت واضغط تجميع.', aiRunning: 'المساعد بيبني التطبيق…',
    oldPass: 'كلمة المرور الحالية', newPass: 'كلمة المرور الجديدة', changePass: 'تغيير كلمة المرور', passChanged: 'تم تغيير كلمة المرور',
    allowSignup: 'السماح بإنشاء حسابات جديدة', addUser: 'إضافة مستخدم', add: 'إضافة', added: 'تمت الإضافة',
    block: 'إيقاف', unblock: 'تفعيل', blocked: 'موقوف', adminTag: 'أدمن',
    wrong_login: 'اسم المستخدم أو كلمة المرور غير صحيحة', disabled: 'الحساب موقوف', limit: 'محاولات كثيرة، جرّب لاحقاً',
    closed: 'إنشاء الحسابات مغلق حالياً', bad_username: 'اسم المستخدم من 3 إلى 20: حروف إنجليزية صغيرة وأرقام و _ .',
    bad_password: 'كلمة المرور 6 أحرف على الأقل', taken: 'اسم المستخدم مستخدم', wrong_password: 'كلمة المرور الحالية غير صحيحة',
    offline: 'تعذر الاتصال بالسيرفر، تأكد من الإنترنت', sessionEnded: 'انتهت الجلسة، سجل الدخول مرة أخرى',
    update: 'هذا الإصدار قديم، حدّث التطبيق عشان تكمل',
    err_login: 'سجل الدخول أولاً', pub_login: 'تم إنشاء التطبيق لكن لم يُنشر. سجل الخروج ثم ادخل وابنِه مرة أخرى.',
    projects: 'المشاريع', projectsSub: 'كل تطبيقاتك محفوظة في حسابك', noProjects: 'لا توجد مشاريع بعد. أي تطبيق تصنعه يظهر هنا.',
    sync_later: 'سيُحفظ في حسابك عند توفر الإنترنت',
    updateTitle: 'تحديث المشروع', edit: 'تحديث', del: 'حذف', confirmDel: 'اضغط مرة أخرى للحذف',
    keepFile: 'الملف الحالي (اختر ملفاً لتغييره)', autoUpdate: 'تحديث تلقائي للمستخدمين',
    autoUpdateHint: 'يُرفع التطبيق للسيرفر، ومن معه نسخة قديمة يُطلب منه التحديث عند فتحها',
    published: 'تم نشر التحديث للمستخدمين ✅', pub_fail: 'تم إنشاء التطبيق لكن فشل النشر. تأكد من الإنترنت واضغط إنشاء مرة أخرى.',
    err_exists: 'يوجد مشروع بنفس اسم الحزمة، حدّثه من قسم المشاريع', err_newer: 'كود الإصدار لازم يكون أكبر من الإصدار السابق',
    err_missing: 'المشروع غير موجود', delFail: 'تعذر الحذف، تأكد من الإنترنت',
    tagline: 'اصنع تطبيقك من موقع أو ملف HTML بسهولة واحترافية عالية', webTitle: 'تحويل موقع إلى تطبيق',
    webSub: 'حوّل أي رابط موقع ويب إلى تطبيق أندرويد', htmlTitle: 'تحويل HTML إلى تطبيق',
    htmlSub: 'تجميع ملفات الأكواد المحلية في حزمة APK', basic: 'بيانات التطبيق الأساسية', appName: 'اسم التطبيق',
    namePh: 'تطبيقي', siteUrl: 'رابط الموقع', pkg: 'اسم الحزمة (Package name)', version: 'الإصدار', vcode: 'كود الإصدار',
    vnote: 'ملاحظة: زوّد كود الإصدار رقمياً مع كل تحديث جديد للتطبيق.', perms: 'صلاحيات التطبيق', pNet: 'الإنترنت',
    pState: 'حالة الشبكة', pCam: 'الكاميرا', pMic: 'الميكروفون', pLoc: 'الموقع الجغرافي', pStore: 'التخزين (أندرويد 9 وأقدم)',
    pVib: 'الاهتزاز', icon: 'صورة التطبيق', square: 'مربعة', circle: 'دائرية', preview: 'معاينة الأيقونة',
    drag: 'اسحب لتحريك الصورة، وقرّب بإصبعين للتكبير', pickImg: 'اختيار صورة', build: 'إنشاء التطبيق',
    source: 'ملف المشروع المصدري', pickHtml: 'اختيار ملف HTML', noFile: 'لم يتم اختيار ملف', settings: 'الإعدادات',
    language: 'اللغة', theme: 'ثيم التطبيق', light: 'أبيض', dark: 'أسود', install: 'تثبيت', save: 'حفظ APK',
    close: 'إغلاق', building: 'جاري إنشاء التطبيق…', ready: 'التطبيق جاهز ✅', failed: 'فشل الإنشاء',
    badImage: 'تعذر قراءة الصورة', badHtmlExt: 'اختر ملف ينتهي بـ .html',
    err_name: 'اكتب اسم التطبيق', err_package: 'اسم الحزمة غير صحيح، مثال: com.example.app',
    err_self: 'اسم الحزمة ده خاص بالتطبيق نفسه', err_version: 'اكتب رقم الإصدار', err_code: 'كود الإصدار لازم يكون 1 أو أكثر',
    err_url: 'اكتب رابط موقع صحيح', err_html: 'اختر ملف HTML', err_icon: 'اختر صورة التطبيق'
  },
  en: {
    plans: 'Subscriptions', freePlan: 'Free', plan_week: 'Weekly plan', plan_month: 'Monthly plan', plan_year: 'Yearly plan',
    short_week: 'Weekly', short_month: 'Monthly', short_year: 'Yearly', cancelSub: 'Cancel plan', current: 'Your plan',
    buildsUsed: 'Apps created', expiresOn: 'Ends on', subOnly: 'This feature is for subscribers only',
    feat_builds: 'Create {n} apps', feat_update: 'Update HTML apps and projects, plus automatic updates', feat_badge: 'A badge next to your name',
    freeFeat: 'Free: create 5 apps, no updates',
    plansNote: 'Tap a plan to chat with the admin on WhatsApp and send your username after paying. The plan is activated for you, and its features end when it expires.',
    waMessage: 'Hello, I want to subscribe to the {plan} for {price}.\nUsername: {user}',
    phone: 'Phone number', phoneLabel: 'Phone', bad_phone: 'Enter a valid phone number', device_used: 'This device already has an account',
    phone_used: 'This phone number is used by another account', err_sub: 'Updating apps is for subscribers only',
    err_quota: 'You reached the limit of apps you can create, subscribe for more',
    orientation: 'Screen orientation', portrait: 'Portrait', landscape: 'Landscape', auto: 'Auto',
    addAds: 'Add ads', addAdsHint: 'AdMob or Start.io — subscribers only', adsAppId: 'App ID',
    adsBanner: 'Banner ad', adsInter: 'Interstitial ad (full screen)', adsRewarded: 'Rewarded ad (shown by MTAds.showRewarded())',
    adsRewardedHint: 'In the page code: call MTAds.showRewarded(), then set window.onMTReward = function(){ ... } to give the reward',
    adsOn: 'On', adsTop: 'Top', adsBottom: 'Bottom', adsEvery: 'Every how many minutes (0 = only when opened)',
    adsNote: 'Take the ids from your AdMob or Start.io account. Use real ids only when you publish.',
    err_ads: 'The ads settings are incomplete or wrong (App ID and at least one ad)',
    err_ads_sub: 'Ads are for subscribers only', err_ads_missing: 'This version has no ads template',
    editorTitle: 'HTML editor', editorSub: 'Write code and preview it', tabCode: 'Code', tabPreview: 'Preview',
    openFile: 'Open file', template: 'Template', toApp: 'Build', code: 'Code',
    login: 'Sign in', signin: 'Sign in', signup: 'Create a new account', register: 'Create account', haveAccount: 'I have an account',
    username: 'Username', password: 'Password', account: 'Account', users: 'Users', logout: 'Sign out',
    search: 'Search by name, phone or device', devices: 'Devices without an account', lastSeen: 'Last seen', notRegistered: 'No account yet', noDevices: 'No devices without an account',
    guide: 'How to use the app', guideSkip: 'Skip', guideNext: 'Next', guideDone: 'Done',
    assistant: 'Assistant', aiQuota: 'Left this week: {left} of {limit} (builds {builds} · updates {updates}) · resets {date}',
    aiPrivacy: 'The robot only dances when music is playing on the device — it never listens or records.',
    aiBuild: 'Build the app', aiIdeaPh: 'Describe your idea: an app or a game, and what it should do.',
    aiUpdateIdea: 'Describe what you want changed in this project.',
    aiAdmin: 'Admin account: the assistant has no limit.', aiLoading: 'Reading your allowance…',
    aiYou: 'You choose', aiNeedIdea: 'Write your idea first', aiNeedProject: 'Pick the project you want to change',
    aiNoProjects: 'No projects yet. Build one first.', aiFailed: 'The assistant cannot build right now, try again.',
    aiRefused: 'The assistant only builds apps and games.', aiDefaultName: 'Assistant app',
    aiAds: 'Ads need your own ids: type them below and press Build.', aiRunning: 'The assistant is building…',
    oldPass: 'Current password', newPass: 'New password', changePass: 'Change password', passChanged: 'Password changed',
    allowSignup: 'Allow new sign-ups', addUser: 'Add user', add: 'Add', added: 'Added',
    block: 'Block', unblock: 'Unblock', blocked: 'Blocked', adminTag: 'Admin',
    wrong_login: 'Wrong username or password', disabled: 'This account is blocked', limit: 'Too many attempts, try later',
    closed: 'Sign-ups are closed', bad_username: 'Username: 3 to 20 of a-z, 0-9, _ and .',
    bad_password: 'Password needs at least 6 characters', taken: 'Username is taken', wrong_password: 'Current password is wrong',
    offline: 'Cannot reach the server, check the internet', sessionEnded: 'Session ended, sign in again',
    update: 'This version is out of date, update the app to continue',
    err_login: 'Sign in first', pub_login: 'Built but not published. Sign out, sign in and build again.',
    projects: 'Projects', projectsSub: 'All your apps, saved to your account', noProjects: 'No projects yet. Every app you build shows up here.',
    sync_later: 'Will be saved to your account when online',
    updateTitle: 'Update project', edit: 'Update', del: 'Delete', confirmDel: 'Tap again to delete',
    keepFile: 'Current file (choose one to replace it)', autoUpdate: 'Automatic updates for users',
    autoUpdateHint: 'The app is uploaded to the server, and older copies are asked to update when opened',
    published: 'Update published to your users ✅', pub_fail: 'The app was built but publishing failed. Check the internet and build again.',
    err_exists: 'A project already uses this package name, update it from Projects', err_newer: 'Version code must be higher than the previous one',
    err_missing: 'Project not found', delFail: 'Could not delete, check the internet',
    tagline: 'Turn a website or an HTML file into your own Android app', webTitle: 'Website to app',
    webSub: 'Turn any website link into an Android app', htmlTitle: 'HTML to app',
    htmlSub: 'Package a local HTML file as an APK', basic: 'App details', appName: 'App name',
    namePh: 'My app', siteUrl: 'Website link', pkg: 'Package name', version: 'Version', vcode: 'Version code',
    vnote: 'Raise the version code with every update of your app.', perms: 'App permissions', pNet: 'Internet',
    pState: 'Network state', pCam: 'Camera', pMic: 'Microphone', pLoc: 'Location', pStore: 'Storage (Android 9 and older)',
    pVib: 'Vibration', icon: 'App icon', square: 'Square', circle: 'Circle', preview: 'Icon preview',
    drag: 'Drag to move the picture, pinch to zoom', pickImg: 'Choose picture', build: 'Build app',
    source: 'Source file', pickHtml: 'Choose HTML file', noFile: 'No file chosen', settings: 'Settings',
    language: 'Language', theme: 'App theme', light: 'Light', dark: 'Black', install: 'Install', save: 'Save APK',
    close: 'Close', building: 'Building your app…', ready: 'Your app is ready ✅', failed: 'Build failed',
    badImage: 'Could not read the picture', badHtmlExt: 'Choose a file ending in .html',
    err_name: 'Enter the app name', err_package: 'Invalid package name, for example: com.example.app',
    err_self: 'This package name belongs to MT APK itself', err_version: 'Enter the version', err_code: 'Version code must be 1 or more',
    err_url: 'Enter a valid website link', err_html: 'Choose an HTML file', err_icon: 'Choose an app icon'
  }
};
var lang = 'ar', theme = 'dark';
var htmlFile = null; // {name, base64}
var editing = null; // saved project being updated
var user = null; // {name, admin} when signed in
var registering = false;
var billing = null; // /billing/status
var orient = { web: 'auto', html: 'auto' };
var adsUi = { web: { provider: 'admob', top: false }, html: { provider: 'admob', top: false } };
var editorProject = null, fromEditor = false;

function t(key) { return T[lang][key] || key; }

function applySettings() {
  var root = document.documentElement;
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  root.classList.toggle('dark', theme === 'dark');
  all('[data-i18n]', function (e) { e.textContent = t(e.getAttribute('data-i18n')); });
  all('[data-i18n-ph]', function (e) { e.placeholder = t(e.getAttribute('data-i18n-ph')); });
  all('[data-set]', function (e) {
    e.classList.toggle('on', e.dataset.value === (e.dataset.set === 'lang' ? lang : theme));
  });
  htmlLabels();
  accountLabels();
  if ($('screen-admin').classList.contains('active')) loadUsers();
  if ($('screen-projects').classList.contains('active')) showProjects();
  if (bridge) bridge.saveSettings(lang, theme);
}

/** No account, no app: without a session the login screen is the only screen. */
function navigateTo(id) {
  if (!user && id !== 'screen-login') return;
  if (id === 'screen-admin' && !(user && user.admin)) return;
  all('.screen-view', function (e) { e.classList.toggle('active', e.id === id); });
  var fab = $('ai-fab');
  var home = id === 'screen-home' && !!user;
  fab.classList.toggle('hidden', !home);
  if (!home) fab.classList.remove('dance');
  if (bridge) bridge.whistle(home);
}

/** Called by the Android back button. */
function goBack() {
  if (!user) return false; // nothing to go back to before signing in
  if (!$('dialog').classList.contains('hidden')) {
    if ($('spinner').classList.contains('hidden')) closeDialog();
    return true;
  }
  if ($('screen-home').classList.contains('active') || $('screen-login').classList.contains('active')) return false;
  if ($('screen-editor').classList.contains('active')) { navigateTo(editorProject ? 'screen-projects' : 'screen-home'); return true; }
  if ($('screen-admin').classList.contains('active')) { navigateTo('screen-settings'); return true; }
  var form = $('screen-html').classList.contains('active') || $('screen-web').classList.contains('active');
  navigateTo(form && fromEditor ? 'screen-editor' : editing && form ? 'screen-projects' : 'screen-home');
  return true;
}

var toastTimer;
function showToast(message) {
  var toast = $('toast-banner');
  $('toast-message').textContent = message;
  toast.classList.remove('opacity-0', 'translate-y-4');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toast.classList.add('opacity-0', 'translate-y-4'); }, 2800);
}

// ---------- icon: drag to move, pinch to zoom, square or circle ----------
var icons = {};
['web', 'html'].forEach(function (prefix) {
  var canvas = $(prefix + '-icon-img');
  var st = icons[prefix] = { image: null, zoom: 1, dx: 0, dy: 0, circle: false };
  var pointers = new Map();

  st.draw = function () {
    var c = canvas.getContext('2d'), s = canvas.width, img = st.image;
    c.clearRect(0, 0, s, s);
    if (!img) return;
    st.zoom = Math.max(1, Math.min(6, st.zoom));
    var scale = s / Math.min(img.width, img.height) * st.zoom;
    var w = img.width * scale, h = img.height * scale;
    st.dx = Math.max(-(w - s) / 2, Math.min((w - s) / 2, st.dx));
    st.dy = Math.max(-(h - s) / 2, Math.min((h - s) / 2, st.dy));
    c.save();
    c.beginPath();
    if (st.circle) c.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); else c.rect(0, 0, s, s);
    c.clip();
    c.drawImage(img, (s - w) / 2 + st.dx, (s - h) / 2 + st.dy, w, h);
    c.restore();
  };

  function spread() {
    var p = Array.from(pointers.values());
    return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  }
  canvas.addEventListener('pointerdown', function (e) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener('pointermove', function (e) {
    var p = pointers.get(e.pointerId);
    if (!p) return;
    var before = pointers.size === 2 ? spread() : 0;
    var k = canvas.width / canvas.getBoundingClientRect().width;
    if (pointers.size === 1) { st.dx += (e.clientX - p.x) * k; st.dy += (e.clientY - p.y) * k; }
    p.x = e.clientX; p.y = e.clientY;
    if (before > 0) st.zoom *= spread() / before;
    st.draw();
  });
  ['pointerup', 'pointercancel'].forEach(function (n) {
    canvas.addEventListener(n, function (e) { pointers.delete(e.pointerId); });
  });
  canvas.addEventListener('wheel', function (e) { e.preventDefault(); st.zoom *= e.deltaY < 0 ? 1.1 : 0.9; st.draw(); });

  $(prefix + '-icon-input').addEventListener('change', function () {
    var file = this.files && this.files[0];
    if (!file) return;
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () { URL.revokeObjectURL(url); setIconImage(prefix, img); };
    img.onerror = function () { URL.revokeObjectURL(url); showToast(t('badImage')); };
    img.src = url;
  });
});

function setIconImage(prefix, img) {
  var st = icons[prefix];
  st.image = img; st.zoom = 1; st.dx = st.dy = 0;
  $(prefix + '-icon-img').classList.remove('hidden');
  $(prefix + '-icon-placeholder').classList.add('hidden');
  st.draw();
}

function setIconShape(prefix, shape) {
  var preview = $(prefix + '-icon-preview');
  preview.classList.toggle('rounded-full', shape === 'circle');
  preview.classList.toggle('rounded-2xl', shape !== 'circle');
  ['square', 'circle'].forEach(function (s) {
    var b = $(prefix + '-shape-' + s);
    b.classList.toggle('bg-brand', s === shape);
    b.classList.toggle('text-white', s === shape);
    b.classList.toggle('text-muted', s !== shape);
  });
  icons[prefix].circle = shape === 'circle';
  icons[prefix].draw();
}

// ---------- html file ----------
$('html-file-input').addEventListener('change', function () {
  var file = this.files && this.files[0];
  if (!file) return;
  if (!/\.html?$/i.test(file.name)) { showToast(t('badHtmlExt')); return; }
  var reader = new FileReader();
  reader.onload = function () {
    htmlFile = { name: file.name, base64: String(reader.result).split(',')[1] || '' };
    htmlLabels();
  };
  reader.readAsDataURL(file);
});

function htmlLabels() {
  var status = $('html-file-status');
  status.removeAttribute('data-i18n');
  status.textContent = htmlFile ? htmlFile.name : t(editing ? 'keepFile' : 'noFile');
  status.classList.toggle('text-muted', !htmlFile);
  status.classList.toggle('text-emerald-500', !!htmlFile);
  titles();
}

function titles() {
  ['web', 'html'].forEach(function (p) {
    var key = editing && editing.type === (p === 'web' ? 'url' : 'html') ? 'updateTitle' : p + 'Title';
    $(p + '-title').setAttribute('data-i18n', key);
    $(p + '-title').textContent = t(key);
  });
}

// ---------- account ----------
var calls = {}, callId = 0;

/** done(error, data): error is a key of T, or null. */
function api(method, path, body, done) {
  calls[++callId] = done;
  bridge.api(callId, method, path, body ? JSON.stringify(body) : '');
}

/** Called from Android. */
function onApi(id, status, text) {
  var done = calls[id];
  delete calls[id];
  var data = {};
  try { data = JSON.parse(text); } catch (e) { /* not JSON */ }
  if (status === 401 && data.error === 'login' && user) { signOut(); showToast(t('sessionEnded')); return; }
  if (done) done(status === 200 ? null : (T[lang][data.error] ? data.error : 'offline'), data);
}

function accountLabels() {
  $('login-title').textContent = t(registering ? 'register' : 'login');
  $('login-submit').textContent = t(registering ? 'register' : 'signin');
  $('login-switch').textContent = t(registering ? 'haveAccount' : 'signup');
  $('account-name').textContent = user ? user.name : '';
  $('open-admin').classList.toggle('hidden', !(user && user.admin));
  $('login-phone').classList.toggle('hidden', !registering);
  renderBilling();
}

function signOut() {
  bridge.signOut();
  user = null;
  billing = null;
  editing = null;
  registering = false;
  closeDialog();
  accountLabels();
  navigateTo('screen-login');
}

$('login-switch').addEventListener('click', function () { registering = !registering; accountLabels(); });
$('login-form').addEventListener('submit', function (e) {
  e.preventDefault();
  var button = $('login-submit');
  if (button.disabled) return;
  button.disabled = true;
  var body = { username: $('login-user').value.trim().toLowerCase(), password: $('login-pass').value };
  if (registering) { body.phone = $('login-phone').value.trim(); body.device = bridge ? bridge.device() : ''; }
  api('POST', registering ? '/auth/register' : '/auth/login', body, function (error, data) {
      button.disabled = false;
      if (error) { showToast(t(error)); return; }
      user = { name: data.username, admin: data.admin };
      $('login-pass').value = '';
      registering = false;
      accountLabels();
      navigateTo('screen-home');
      bridge.sync();
      loadBilling();
      if (guideOn || guideWaiting) setTimeout(function () { guideStart('home'); }, 500);
    });
});
$('logout').addEventListener('click', function () { api('POST', '/auth/logout', {}, function () {}); signOut(); });
$('password-form').addEventListener('submit', function (e) {
  e.preventDefault();
  api('POST', '/auth/password', { old: $('old-pass').value, password: $('next-pass').value }, function (error) {
    if (error) { showToast(t(error)); return; }
    $('old-pass').value = $('next-pass').value = '';
    showToast(t('passChanged'));
  });
});

// ---------- subscriptions ----------
var PLANS = [
  { id: 'week', price: '$3', limit: 10 },
  { id: 'month', price: '$11.99', limit: 15 },
  { id: 'year', price: '$39.99', limit: 300 }
];
var GEMS = { week: ['#FFFFFF', '#94A3B8'], month: ['#3B82F6', '#1D4ED8'], year: ['#FACC15', '#CA8A04'] };

/** A constant SVG: white for weekly, blue for monthly, yellow for yearly, an outline for no plan. */
function gemSvg(plan) {
  var c = GEMS[plan];
  return '<svg class="w-5 h-5" viewBox="0 0 24 24" fill="' + (c ? c[0] : 'none') + '" stroke="' + (c ? c[1] : 'currentColor') +
    '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M10 3 8 9l4 12 4-12-2-6"/></svg>';
}
function dateText(ms) { return new Date(ms).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB'); }
function isPaid() { return !billing || billing.active || billing.admin; } // unknown: let the server decide

function loadBilling() {
  if (!user) return;
  api('GET', '/billing/status', null, function (error, data) { if (!error) { billing = data; renderBilling(); } });
}

function renderBilling() {
  var plan = billing && billing.active ? billing.plan : null;
  $('home-gem').innerHTML = gemSvg(plan);
  $('account-badge').innerHTML = plan ? gemSvg(plan) : '';
  $('plan-badge').innerHTML = gemSvg(plan);
  $('plan-name').textContent = billing && billing.admin ? t('adminTag') : plan ? t('plan_' + plan) : t('freePlan');
  var detail = '';
  if (billing && !billing.admin) {
    detail = t('buildsUsed') + ': ' + billing.used + ' / ' + billing.limit;
    if (plan) detail += ' · ' + t('expiresOn') + ' ' + dateText(billing.expires);
  }
  $('plan-detail').textContent = detail;
  var list = $('plan-list');
  list.textContent = '';
  PLANS.forEach(function (p) {
    var card = element('button', 'btn-press w-full text-start rounded-2xl border p-4 space-y-2 bg-surface/90 ' +
      (plan === p.id ? 'border-brand' : 'border-borderSubtle'));
    card.type = 'button';
    var top = element('div', 'flex items-center gap-2');
    var gem = element('span', ''); gem.innerHTML = gemSvg(p.id);
    top.appendChild(gem);
    top.appendChild(element('span', 'flex-1 text-base font-bold text-ink', t('plan_' + p.id) + (plan === p.id ? ' ✓' : '')));
    top.appendChild(element('span', 'text-base font-bold text-brand', p.price));
    card.appendChild(top);
    [t('feat_builds').replace('{n}', p.limit), t('feat_update'), t('feat_badge')].forEach(function (line) {
      card.appendChild(element('p', 'text-xs text-muted', '• ' + line));
    });
    card.addEventListener('click', function () { subscribe(p); });
    list.appendChild(card);
  });
  list.appendChild(element('p', 'text-xs text-muted text-center', t('freeFeat')));
}

function subscribe(p) {
  var number = billing && billing.whatsapp;
  if (!number) { showToast(t('offline')); loadBilling(); return; }
  var text = t('waMessage').replace('{plan}', t('plan_' + p.id)).replace('{price}', p.price).replace('{user}', user.name);
  bridge.openUrl('https://wa.me/' + number + '?text=' + encodeURIComponent(text));
}

// ---------- html editor ----------
var STARTER = '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="UTF-8">\n' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>تطبيقي</title>\n<style>\n' +
  '  body{font-family:sans-serif;margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;' +
  'justify-content:center;gap:16px;background:#0f172a;color:#fff}\n' +
  '  button{padding:12px 28px;border:0;border-radius:14px;background:#e11d48;color:#fff;font-size:18px}\n' +
  '</style>\n</head>\n<body>\n  <h1>مرحباً بالعالم 👋</h1>\n' +
  '  <button onclick="this.textContent=\'تم الضغط ✅\'">اضغط هنا</button>\n</body>\n</html>\n';
var previewRuns = 0, draftTimer;

function b64(text) {
  var bytes = new TextEncoder().encode(text), s = '';
  for (var i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(s);
}
function unb64(data) {
  var s = atob(data), bytes = new Uint8Array(s.length);
  for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function showTab(tab) {
  all('[data-tab]', function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
  $('editor-code').classList.toggle('hidden', tab !== 'code');
  $('editor-preview').classList.toggle('hidden', tab !== 'preview');
  if (tab === 'preview') $('preview-frame').src = 'preview.html?' + (++previewRuns);
}

/** project: a saved HTML project whose code is edited, or null for a new page. */
function openEditor(project) {
  editorProject = project;
  $('editor-text').value = project ? unb64(bridge.projectHtml(project.id)) : (bridge && bridge.loadDraft()) || STARTER;
  showTab('code');
  navigateTo('screen-editor');
}

window.addEventListener('message', function (e) {
  var frame = $('preview-frame');
  if (e.source === frame.contentWindow && e.data === 'ready') frame.contentWindow.postMessage($('editor-text').value, '*');
});

function insertText(text) {
  var box = $('editor-text');
  box.focus();
  box.setRangeText(text, box.selectionStart, box.selectionEnd, 'end');
  box.dispatchEvent(new Event('input'));
}
['<', '>', '/', '"', '=', '{', '}', '(', ')', ';', ':', '#', '  '].forEach(function (key) {
  var b = element('button', 'btn-press shrink-0 min-w-[2.5rem] px-3 py-2 rounded-lg bg-card border border-borderSubtle text-sm font-mono text-ink', key.trim() || 'Tab');
  b.type = 'button';
  b.addEventListener('pointerdown', function (e) { e.preventDefault(); }); // keep the keyboard open
  b.addEventListener('click', function () { insertText(key); });
  $('editor-keys').appendChild(b);
});
$('editor-text').addEventListener('input', function () {
  clearTimeout(draftTimer);
  if (!editorProject) draftTimer = setTimeout(function () { if (bridge) bridge.saveDraft(this.value); }.bind(this), 600);
});
$('editor-template').addEventListener('click', function () { $('editor-text').value = STARTER; $('editor-text').dispatchEvent(new Event('input')); });
$('editor-file').addEventListener('change', function () {
  var file = this.files && this.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function () { $('editor-text').value = String(reader.result); $('editor-text').dispatchEvent(new Event('input')); };
  reader.readAsText(file);
  this.value = '';
});
$('editor-build').addEventListener('click', function () {
  var code = $('editor-text').value;
  if (!code.trim()) return;
  openForm('html', editorProject);
  fromEditor = true;
  htmlFile = { name: 'index.html', base64: b64(code) };
  htmlLabels();
});

// ---------- admin ----------
var adminUsers = [], adminInstalls = [];

function loadUsers() {
  api('GET', '/admin/users', null, function (error, data) {
    if (error) { showToast(t(error)); return; }
    $('admin-signup').checked = data.registration;
    adminUsers = data.users || [];
    adminInstalls = data.installs || [];
    showUsers();
  });
}

/** What the search box matches: the username, the phone, the device id or the phone model. */
function found(entry, q) {
  return !q || [entry.username, entry.phone, entry.device, entry.model].some(function (v) {
    return v && String(v).toLowerCase().indexOf(q) >= 0;
  });
}

/** The list: the accounts, then the phones that opened the app without registering. */
function showUsers() {
  var q = $('user-search').value.trim().toLowerCase();
  var list = $('user-list');
  list.textContent = '';
  adminUsers.filter(function (u) { return found(u, q); }).forEach(function (u) {
      var card = element('div', 'bg-surface/90 border border-borderSubtle rounded-2xl p-3 space-y-2');
      var row = element('div', 'flex items-center gap-2');
      var info = element('div', 'min-w-0 flex-1');
      var name = element('p', 'text-sm font-mono font-bold text-ink truncate flex items-center gap-1.5');
      var gemBox = element('span', ''); gemBox.innerHTML = u.plan ? gemSvg(u.plan) : '';
      name.appendChild(gemBox); name.appendChild(document.createTextNode(u.username));
      info.appendChild(name);
      if (u.phone) info.appendChild(element('p', 'text-xs font-mono text-muted', t('phoneLabel') + ': ' + u.phone));
      if (u.plan) info.appendChild(element('p', 'text-xs text-muted', t('short_' + u.plan) + ' · ' + t('expiresOn') + ' ' + dateText(u.expires)));
      if (u.admin || u.disabled) info.appendChild(element('p', 'text-xs text-brand', t(u.admin ? 'adminTag' : 'blocked')));
      row.appendChild(info);
      card.appendChild(row);
      if (!u.admin) {
        var toggle = element('button', 'btn-press px-3 py-2 rounded-xl bg-card border border-borderSubtle text-xs font-bold text-ink', t(u.disabled ? 'unblock' : 'block'));
        var del = element('button', 'btn-press px-3 py-2 rounded-xl bg-brand text-white text-xs font-bold', t('del'));
        toggle.type = del.type = 'button';
        toggle.addEventListener('click', function () {
          api('POST', '/admin/users/' + u.username, { disabled: !u.disabled }, afterAdmin);
        });
        var armed = false;
        del.addEventListener('click', function () {
          if (!armed) { armed = true; del.textContent = t('confirmDel'); return; }
          api('DELETE', '/admin/users/' + u.username, null, afterAdmin);
        });
        row.appendChild(toggle); row.appendChild(del);
        var plansRow = element('div', 'flex gap-1.5');
        ['week', 'month', 'year', 'none'].forEach(function (plan) {
          var on = u.plan === plan;
          var b = element('button', 'btn-press flex-1 py-2 rounded-xl text-xs font-bold border ' +
            (on ? 'bg-brand text-white border-brand' : 'bg-card text-ink border-borderSubtle'),
            t(plan === 'none' ? 'cancelSub' : 'short_' + plan));
          b.type = 'button';
          b.addEventListener('click', function () { api('POST', '/admin/users/' + u.username, { plan: plan }, afterAdmin); });
          plansRow.appendChild(b);
        });
        card.appendChild(plansRow);
      }
      list.appendChild(card);
  });
  var devices = $('device-list');
  devices.textContent = '';
  var shown = adminInstalls.filter(function (i) { return found(i, q); });
  if (!shown.length) devices.appendChild(element('p', 'text-xs text-muted', t('noDevices')));
  shown.forEach(function (i) {
    var card = element('div', 'bg-card border border-borderSubtle rounded-xl p-3 space-y-1');
    card.appendChild(element('p', 'text-sm font-mono font-bold text-ink truncate', i.model || i.device));
    card.appendChild(element('p', 'text-xs text-muted', i.device + ' · v' + (i.versionName || i.version) + ' · ' + t('lastSeen') + ' ' + dateText(i.last)));
    card.appendChild(element('p', 'text-xs text-brand', t('notRegistered')));
    devices.appendChild(card);
  });
}
$('user-search').addEventListener('input', showUsers);
function afterAdmin(error) {
  if (error) showToast(t(error));
  loadUsers();
}
$('admin-signup').addEventListener('change', function () {
  api('POST', '/admin/settings', { registration: this.checked }, afterAdmin);
});
$('add-user').addEventListener('submit', function (e) {
  e.preventDefault();
  api('POST', '/admin/users', { username: $('new-user').value.trim().toLowerCase(), password: $('new-pass').value }, function (error) {
    if (error) { showToast(t(error)); return; }
    $('new-user').value = $('new-pass').value = '';
    showToast(t('added'));
    loadUsers();
  });
});

// ---------- projects ----------
/** Fills a form ('web' or 'html'): empty for a new app, or from a saved project to update it. */
function openForm(prefix, project) {
  editing = project;
  fromEditor = false;
  orient[prefix] = project && project.orientation || 'auto';
  setOrientation(prefix);
  htmlFile = null;
  $('html-file-input').value = '';
  $(prefix + '-icon-input').value = '';
  $(prefix + '-name').value = project ? project.appName : '';
  $(prefix + '-pkg').value = project ? project.packageName : '';
  $(prefix + '-pkg').readOnly = !!project;
  $(prefix + '-pkg').classList.toggle('opacity-60', !!project);
  $(prefix + '-vname').value = project ? project.versionName : '1.0';
  $(prefix + '-vcode').value = project ? project.versionCode + 1 : 1;
  $(prefix + '-auto').checked = isPaid() && (project ? project.autoUpdate : true);
  $(prefix + '-auto').disabled = !isPaid();
  if (prefix === 'web') $('web-url').value = project ? project.url : '';
  all('#screen-' + prefix + ' input[data-perm]', function (b) {
    var first = b.dataset.perm.split(',')[0];
    b.checked = /INTERNET$/.test(first) && (prefix === 'web' || !project) ? true
      : !!project && project.permissions.indexOf(first) >= 0;
  });
  icons[prefix].image = null;
  $(prefix + '-icon-img').classList.add('hidden');
  $(prefix + '-icon-placeholder').classList.remove('hidden');
  setIconShape(prefix, project && project.circle ? 'circle' : 'square');
  if (project) {
    var img = new Image();
    img.onload = function () { if (editing === project && !icons[prefix].image) setIconImage(prefix, img); };
    img.src = 'data:image/png;base64,' + project.icon;
  }
  fillAds(prefix, project && project.ads);
  htmlLabels();
  navigateTo('screen-' + prefix);
  all('#screen-' + prefix + ' > div', function (e) { e.scrollTop = 0; });
}

// ---------- ads ----------
function renderAds(p) {
  var on = $(p + '-ads').checked, st = adsUi[p];
  $(p + '-ads-panel').classList.toggle('hidden', !on);
  all('[data-aprov][data-for="' + p + '"]', function (b) { b.classList.toggle('on', b.dataset.aprov === st.provider); });
  all('[data-apos][data-for="' + p + '"]', function (b) { b.classList.toggle('on', (b.dataset.apos === 'top') === st.top); });
  all('#' + p + '-ads-panel [data-aonly]', function (e) { e.classList.toggle('hidden', e.dataset.aonly !== st.provider); });
  $(p + '-ads-app').placeholder = st.provider === 'admob' ? 'ca-app-pub-xxxx~xxxx' : '2xxxxxxxx';
}
function fillAds(p, ads) {
  adsUi[p] = { provider: ads && ads.provider || 'admob', top: !!(ads && ads.bannerTop) };
  $(p + '-ads').checked = !!ads;
  $(p + '-ads-app').value = ads ? ads.appId : '';
  var admob = adsUi[p].provider === 'admob';
  [['banner', 'banner'], ['inter', 'interstitial'], ['rew', 'rewarded']].forEach(function (k) {
    var input = $(p + '-ads-' + k[0]), sw = $(p + '-ads-' + k[0] + '-on');
    var v = ads ? ads[k[1]] || '' : '';
    if (input) input.value = admob ? v : '';
    if (sw) sw.checked = !admob && !!v;
  });
  $(p + '-ads-every').value = ads && ads.interval !== undefined ? ads.interval : 3;
  renderAds(p);
}
function collectAds(p) {
  if (!$(p + '-ads').checked) return null;
  var st = adsUi[p], admob = st.provider === 'admob';
  var unit = function (k) {
    if (admob) { var i = $(p + '-ads-' + k); return i ? i.value.trim() : ''; }
    var sw = $(p + '-ads-' + k + '-on');
    return sw && sw.checked ? '1' : '';
  };
  return {
    provider: st.provider, appId: $(p + '-ads-app').value.trim(), banner: unit('banner'), bannerTop: st.top,
    interstitial: unit('inter'), rewarded: p === 'html' ? unit('rew') : '',
    interval: Math.max(0, Math.min(120, parseInt($(p + '-ads-every').value, 10) || 0))
  };
}
['web', 'html'].forEach(function (p) {
  $(p + '-ads').addEventListener('change', function () {
    if (this.checked && !isPaid()) { this.checked = false; showToast(t('subOnly')); navigateTo('screen-plans'); loadBilling(); return; }
    if (this.checked && boot.ads === false) { this.checked = false; showToast(t('err_ads_missing')); return; }
    renderAds(p);
  });
});

function setOrientation(prefix) {
  all('[data-orient][data-for="' + prefix + '"]', function (b) { b.classList.toggle('on', b.dataset.orient === orient[prefix]); });
}
['web', 'html'].forEach(function (p) {
  $(p + '-auto').closest('label').addEventListener('click', function () { if ($(p + '-auto').disabled) showToast(t('subOnly')); });
});

/** Called from Android after the account's projects arrive. */
function onSynced(ok) {
  if (!$('screen-projects').classList.contains('active')) return;
  if (!ok) showToast(t('offline'));
  showProjects();
}

function element(tag, classes, text) {
  var e = document.createElement(tag);
  e.className = classes;
  if (text !== undefined) e.textContent = text;
  return e;
}

function showProjects() {
  var list = $('project-list');
  list.textContent = '';
  var projects = bridge ? JSON.parse(bridge.projects()) : [];
  if (!projects.length) { list.appendChild(element('p', 'text-center text-sm text-muted px-8', t('noProjects'))); return; }
  projects.forEach(function (p) {
    var card = element('div', 'bg-surface/90 border border-borderSubtle rounded-2xl p-3 space-y-3');
    var top = element('div', 'flex items-center gap-3');
    var icon = element('img', 'w-14 h-14 rounded-xl object-cover shrink-0');
    icon.src = 'data:image/png;base64,' + p.icon;
    var info = element('div', 'min-w-0');
    info.appendChild(element('h3', 'text-base font-bold text-ink truncate', p.appName));
    info.appendChild(element('p', 'text-xs font-mono text-muted truncate', p.packageName));
    if (p.type === 'url') info.appendChild(element('p', 'text-xs font-mono text-muted truncate', p.url));
    info.appendChild(element('p', 'text-xs font-mono text-muted', 'v' + p.versionName + ' (' + p.versionCode + ')'));
    top.appendChild(icon); top.appendChild(info);
    var row = element('div', 'flex gap-2');
    var edit = element('button', 'btn-press flex-1 py-2.5 rounded-xl bg-brand text-white text-sm font-bold', t('edit'));
    var del = element('button', 'btn-press px-4 py-2.5 rounded-xl bg-card border border-borderSubtle text-muted text-sm font-bold', t('del'));
    edit.type = del.type = 'button';
    edit.addEventListener('click', function () {
      if (!isPaid()) { showToast(t('subOnly')); navigateTo('screen-plans'); loadBilling(); return; }
      openForm(p.type === 'url' ? 'web' : 'html', p);
    });
    var armed = false;
    del.addEventListener('click', function () {
      if (!armed) { armed = true; del.textContent = t('confirmDel'); return; }
      del.disabled = true;
      bridge.deleteProject(p.id);
    });
    row.appendChild(edit);
    if (p.type !== 'url') {
      var code = element('button', 'btn-press px-4 py-2.5 rounded-xl bg-card border border-borderSubtle text-ink text-sm font-bold', t('code'));
      code.type = 'button';
      code.addEventListener('click', function () { openEditor(p); });
      row.appendChild(code);
    }
    row.appendChild(del);
    card.appendChild(top); card.appendChild(row);
    list.appendChild(card);
  });
}

/** Called from Android. */
function onDeleted(done) {
  if (!done) showToast(t('delFail'));
  showProjects();
}

// ---------- build ----------
function openDialog(title, text, done) {
  $('dialog-title').textContent = title;
  $('dialog-note').textContent = '';
  $('dialog-text').textContent = text;
  $('spinner').classList.toggle('hidden', done);
  $('dialog-actions').classList.toggle('hidden', !done);
  $('dialog').classList.remove('hidden');
  $('dialog').classList.add('flex');
}
function closeDialog() {
  $('dialog').classList.add('hidden');
  $('dialog').classList.remove('flex');
}

function collect(prefix) {
  var value = function (f) { return $(prefix + '-' + f).value.trim(); };
  var permissions = [];
  all('#screen-' + prefix + ' input[data-perm]:checked', function (b) {
    permissions = permissions.concat(b.dataset.perm.split(','));
  });
  var spec = {
    appName: value('name'), packageName: value('pkg'), versionName: value('vname'),
    versionCode: parseInt(value('vcode'), 10) || 0, permissions: permissions,
    icon: icons[prefix].image ? $(prefix + '-icon-img').toDataURL('image/png').split(',')[1] : null
  };
  if (prefix === 'web') {
    var url = value('url');
    spec.url = url && url.indexOf('://') < 0 ? 'https://' + url : url;
  } else {
    spec.html = htmlFile ? htmlFile.base64 : null;
  }
  spec.projectId = editing ? editing.id : '';
  spec.autoUpdate = $(prefix + '-auto').checked;
  spec.circle = icons[prefix].circle;
  spec.orientation = orient[prefix];
  spec.ads = collectAds(prefix);
  return spec;
}

/** Called from Android. error is a key of T or a technical message. */
function onBuilt(error, fileName, note) {
  if (!error) {
    loadBilling();
    openDialog(t('ready'), fileName, true);
    $('dialog-note').textContent = note ? t(note) : '';
    // building again from this form must update the same project, not create a second one
    var prefix = $('screen-web').classList.contains('active') ? 'web'
      : $('screen-html').classList.contains('active') ? 'html' : null;
    if (prefix) {
      var pkg = $(prefix + '-pkg').value.trim();
      var saved = JSON.parse(bridge.projects()).filter(function (p) { return p.packageName === pkg; })[0];
      if (saved) { editing = saved; $(prefix + '-pkg').readOnly = true; htmlLabels(); }
    }
    return;
  }
  closeDialog();
  showToast(T[lang][error] || t('failed') + ': ' + error);
}

document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-go],[data-open],[data-shape],[data-set],[data-build],[data-orient],[data-tab],[data-aprov],[data-apos]');
  if (!b) return;
  var d = b.dataset;
  if (d.tab) showTab(d.tab);
  else if (d.orient) { orient[d.for] = d.orient; setOrientation(d.for); }
  else if (d.aprov) { adsUi[d.for].provider = d.aprov; renderAds(d.for); }
  else if (d.apos) { adsUi[d.for].top = d.apos === 'top'; renderAds(d.for); }
  else if (d.go === 'screen-home') goBack();
  else if (d.go === 'screen-editor') openEditor(null);
  else if (d.go === 'screen-plans') { navigateTo(d.go); loadBilling(); }
  else if (d.go === 'screen-html') openForm('html', null);
  else if (d.go === 'screen-web') openForm('web', null);
  else if (d.go === 'screen-projects') { editing = null; navigateTo(d.go); showProjects(); bridge.sync(); }
  else if (d.go === 'screen-admin') { navigateTo(d.go); loadUsers(); }
  else if (d.go) navigateTo(d.go);
  else if (d.open) $(d.open).click();
  else if (d.shape) setIconShape(d.for, d.shape);
  else if (d.set) { if (d.set === 'lang') lang = d.value; else theme = d.value; applySettings(); }
  else if (d.build) {
    var spec = collect(d.build);
    openDialog(t('building'), '', false);
    bridge.build(JSON.stringify(spec));
  }
});
$('do-install').addEventListener('click', function () { bridge.install(); });
$('do-save').addEventListener('click', function () { bridge.save(); });
$('do-close').addEventListener('click', closeDialog);

// ---------- the assistant: builds and rewrites apps ----------
var AI_COLORS = [
  { id: 'أزرق', css: '#2f6fed' }, { id: 'أحمر', css: '#e11d48' }, { id: 'أخضر', css: '#16a34a' },
  { id: 'بنفسجي', css: '#7c3aed' }, { id: 'برتقالي', css: '#ea580c' }
];
var AI_PERMS = [
  { id: 'إنترنت', list: ['android.permission.INTERNET'] },
  { id: 'كاميرا', list: ['android.permission.CAMERA'] },
  { id: 'الموقع', list: ['android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION'] },
  { id: 'ميكروفون', list: ['android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS'] },
  { id: 'تخزين', list: ['android.permission.WRITE_EXTERNAL_STORAGE'] }
];
var ai = null;

function aiReset() {
  ai = { mode: 'build', project: null, perms: ['إنترنت'], colour: '', splash: '', auto: '', ads: '', answers: {}, busy: false };
}

function aiOpen() {
  aiReset();
  $('ai-idea').value = '';
  $('ai-name').value = '';
  $('ai-pkg').value = '';
  $('ai-run').classList.add('hidden');
  aiMode('build');
  aiChips();
  aiQuota();
  navigateTo('screen-ai');
}

function aiQuota() {
  $('ai-quota').textContent = t('aiLoading');
  api('GET', '/ai/quota', null, function (error, data) {
    if (error) { $('ai-quota').textContent = t(error); return; }
    if (data.admin || data.limit === null) { $('ai-quota').textContent = t('aiAdmin'); return; }
    var left = Math.max(0, data.limit - data.used);
    var when = new Date(data.resets).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB');
    $('ai-quota').textContent = t('aiQuota').replace('{left}', left).replace('{limit}', data.limit)
      .replace('{builds}', data.builds).replace('{updates}', data.updates).replace('{date}', when);
  });
}

function aiMode(mode) {
  ai.mode = mode;
  $('ai-new').classList.toggle('on', mode === 'build');
  $('ai-upd').classList.toggle('on', mode === 'update');
  $('ai-projects').classList.toggle('hidden', mode !== 'update');
  $('ai-idea').placeholder = t(mode === 'update' ? 'aiUpdateIdea' : 'aiIdeaPh');
  if (mode === 'update') aiProjects();
  aiStep(1);
}

function aiStep(n) {
  ['ai-step1', 'ai-step2', 'ai-step3'].forEach(function (id, i) {
    $(id).classList.toggle('hidden', i + 1 !== n);
  });
  var update = ai.mode === 'update';
  $('ai-q-name').classList.toggle('hidden', update);
  $('ai-q-extras').classList.toggle('hidden', !update);
  $('ai-q-perms').classList.toggle('hidden', update);
  $('ai-next2').textContent = update ? t('aiBuild') : t('guideNext');
}

function aiProjects() {
  var box = $('ai-projects');
  box.textContent = '';
  var list = [];
  try { list = JSON.parse(bridge.projects()); } catch (e) { list = []; }
  if (!list.length) { box.appendChild(element('p', 'text-xs text-muted', t('aiNoProjects'))); return; }
  list.forEach(function (p) {
    var on = ai.project && ai.project.id === p.id;
    var card = element('button', 'btn-press w-full text-start rounded-2xl bg-card border p-3 space-y-1 ' + (on ? 'border-brand' : 'border-borderSubtle'));
    card.type = 'button';
    card.appendChild(element('p', 'text-sm font-bold text-ink', p.appName || p.packageName));
    card.appendChild(element('p', 'text-xs text-muted', (p.packageName || '') + ' · v' + (p.versionName || '1.0')));
    card.addEventListener('click', function () { ai.project = p; aiProjects(); });
    box.appendChild(card);
  });
}

function aiChip(text, on, fn) {
  var b = element('button', 'ai-chip btn-press' + (on ? ' on' : ''), text);
  b.type = 'button';
  b.addEventListener('click', fn);
  return b;
}

function aiChips() {
  var colours = $('ai-colors');
  colours.textContent = '';
  AI_COLORS.forEach(function (c) {
    colours.appendChild(aiChip(c.id, ai.colour === c.id, function () {
      ai.colour = ai.colour === c.id ? '' : c.id;
      aiChips();
    }));
  });
  colours.appendChild(aiChip(t('aiYou'), ai.colour === '', function () { ai.colour = ''; aiChips(); }));

  var perms = $('ai-perms');
  perms.textContent = '';
  AI_PERMS.forEach(function (p) {
    var on = ai.perms.indexOf(p.id) >= 0;
    perms.appendChild(aiChip(p.id, on, function () {
      var i = ai.perms.indexOf(p.id);
      if (i >= 0) ai.perms.splice(i, 1); else ai.perms.push(p.id);
      aiChips();
    }));
  });

  var splash = $('ai-splash');
  splash.textContent = '';
  [['نعم', 'yes'], ['لا', 'no'], [t('aiYou'), '']].forEach(function (o) {
    splash.appendChild(aiChip(o[0], ai.splash === o[1], function () { ai.splash = o[1]; aiChips(); }));
  });

  var auto = $('ai-auto');
  auto.textContent = '';
  [['نعم', 'yes'], ['لا', 'no'], [t('aiYou'), '']].forEach(function (o) {
    auto.appendChild(aiChip(o[0], ai.auto === o[1], function () { ai.auto = o[1]; aiChips(); }));
  });

  var ads = $('ai-ads');
  ads.textContent = '';
  [['نعم', 'yes'], ['لا', 'no'], [t('aiYou'), '']].forEach(function (o) {
    ads.appendChild(aiChip(o[0], ai.ads === o[1], function () { ai.ads = o[1]; aiChips(); }));
  });
}

function aiGo() {
  if (!ai || ai.busy) return;
  var idea = $('ai-idea').value.trim();
  if (!idea) { showToast(t('aiNeedIdea')); aiStep(1); return; }
  if (ai.mode === 'update' && !ai.project) { showToast(t('aiNeedProject')); return; }
  var answers = {};
  if (ai.mode === 'build') {
    answers['اسم التطبيق'] = $('ai-name').value.trim() || t('aiYou');
    answers['اسم الباكدج'] = $('ai-pkg').value.trim() || t('aiYou');
    answers['اللون'] = ai.colour || t('aiYou');
    answers['الصلاحيات'] = ai.perms.join('، ') || t('aiYou');
    answers['شاشة البداية متحركة'] = ai.splash === 'yes' ? 'نعم' : ai.splash === 'no' ? 'لا' : t('aiYou');
  } else {
    answers['تحديثات تلقائية'] = ai.auto === 'yes' ? 'نعم' : ai.auto === 'no' ? 'لا' : t('aiYou');
    answers['إعلانات'] = ai.ads === 'yes' ? 'نعم' : ai.ads === 'no' ? 'لا' : t('aiYou');
  }
  ai.answers = answers;
  var payload = { idea: idea, mode: ai.mode, answers: answers };
  if (ai.mode === 'update') {
    var code = '';
    try { code = unb64(bridge.projectHtml(ai.project.id)); } catch (e) { code = ''; }
    if (!code) { showToast(t('aiFailed')); return; }
    payload.code = code;
  }
  ai.busy = true;
  aiStep(0);
  $('ai-run').classList.remove('hidden');
  $('ai-run-text').textContent = t('aiRunning');
  $('ai-run-count').textContent = '';
  bridge.ai(JSON.stringify(payload));
}

function unb64(text) {
  var bin = atob(text), bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (window.TextDecoder) return new TextDecoder().decode(bytes);
  return decodeURIComponent(escape(bin));
}

/** Called from Android while the answer streams in. */
function onAiProgress(chars) {
  if (!ai || !ai.busy) return;
  $('ai-run-count').textContent = chars + ' / 1000';
}

/** Called from Android when the assistant is done (or refused). */
function onAiDone(status, text) {
  if (!ai) return;
  ai.busy = false;
  $('ai-run').classList.add('hidden');
  if (status === 0) { showToast(t('offline')); aiStep(1); return; }
  if (status !== 200) {
    var data = {};
    try { data = JSON.parse(text); } catch (e) { /* not JSON */ }
    showToast(data.message || t('aiFailed'));
    if (data.error === 'ai_quota') aiQuota();
    aiStep(1);
    return;
  }
  var html = aiClean(text);
  if (!html) { showToast(t('aiRefused')); aiStep(1); return; }
  aiBuildApp(html);
}

/** The answer may come wrapped in ```html fences or with a word before it. */
function aiClean(text) {
  var out = String(text || '').trim();
  if (out.indexOf('رفض') === 0) { showToast(out); return null; }
  out = out.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
  var start = out.search(/<!DOCTYPE html/i);
  if (start < 0) start = out.search(/<html/i);
  var end = out.toLowerCase().lastIndexOf('</html>');
  if (start < 0 || end < start) return null;
  return out.slice(start, end + 7);
}

/** A square icon in the chosen colour with the app's first letter. */
function aiIcon(colour, letter) {
  var size = 512, c = document.createElement('canvas');
  c.width = c.height = size;
  var g = c.getContext('2d');
  g.fillStyle = colour;
  g.fillRect(0, 0, size, size);
  g.fillStyle = 'rgba(255,255,255,.16)';
  g.beginPath();
  g.arc(size * 0.5, size * 0.16, size * 0.42, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fff';
  g.font = 'bold ' + Math.round(size * 0.52) + 'px Tajawal, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText((letter || '؟').toUpperCase(), size / 2, size * 0.54);
  return c.toDataURL('image/png');
}

/** Hands the generated code to the normal build, so it lands in Projects like any other app. */
function aiBuildApp(html) {
  var update = ai.mode === 'update' && ai.project;
  var name = ($('ai-name').value || '').trim() || t('aiDefaultName');
  var pkg = ($('ai-pkg').value || '').trim() || ('com.mtapk.ai.' + Date.now().toString(16).slice(-6));
  openForm('html', update ? ai.project : null);
  if (!update) {
    $('html-name').value = name;
    $('html-pkg').value = pkg;
  }
  htmlFile = { name: 'index.html', base64: b64(html) };
  all('#screen-html input[data-perm]', function (b) {
    var first = b.dataset.perm.split(',')[0];
    b.checked = ai.perms.some(function (id) {
      var spec = null;
      AI_PERMS.forEach(function (p) { if (p.id === id) spec = p; });
      return spec && spec.list.indexOf(first) >= 0;
    });
  });
  htmlLabels();
  if (update) {
    $('html-auto').checked = ai.auto !== 'no' && isPaid();
  }
  if (ai.ads === 'yes') { showToast(t('aiAds')); return; } // his own ad ids are typed in the form
  var colour = '#E11D48';
  AI_COLORS.forEach(function (c) { if (c.id === ai.colour) colour = c.css; });
  if (update) {
    setTimeout(aiBuildNow, 220); // let the project's own icon load
    return;
  }
  var img = new Image();
  img.onload = function () {
    setIconImage('html', img);
    setTimeout(aiBuildNow, 80);
  };
  img.src = aiIcon(colour, name.charAt(0));
}

function aiBuildNow() {
  var spec = collect('html');
  openDialog(t('building'), '', false);
  bridge.build(JSON.stringify(spec));
}

$('ai-fab').addEventListener('click', aiOpen);
$('ai-new').addEventListener('click', function () { aiMode('build'); });
$('ai-upd').addEventListener('click', function () { aiMode('update'); });
$('ai-next1').addEventListener('click', function () { aiStep(ai.mode === 'update' ? 2 : 2); });
$('ai-next2').addEventListener('click', function () { if (ai.mode === 'update') aiGo(); else aiStep(3); });
$('ai-go').addEventListener('click', aiGo);

/** Called from Android: music is playing on the phone (no microphone, nothing is heard). */
function onMusic(playing) {
  var fab = $('ai-fab');
  if (!fab) return;
  fab.classList.toggle('dance', !!playing && !fab.classList.contains('hidden'));
}

// ---------- guide: a robot that explains the app, once ----------
// Fixed text, no network. The first step runs before the account exists; the rest after it.
var GUIDE = {
  ar: [
    { screen: 'screen-login', sel: '#login-switch',
      text: 'أهلاً بيك! أنا مساعد MT APK. أول خطوة: اضغط «إنشاء حساب جديد» واعمل حساب — من غيره التطبيق مش هيشتغل.' },
    { screen: 'screen-home', sel: '[data-go="screen-web"]',
      text: 'من هنا تبدأ أول مشروع: «تحويل موقع إلى تطبيق». اكتب اسم التطبيق، وحط رابط الموقع، واختار الأيقونة.' },
    { screen: 'screen-home', sel: '[data-go="screen-html"]',
      text: 'ولو عندك ملف HTML جاهز، اعمله تطبيق من هنا: «تحويل HTML إلى تطبيق».' },
    { screen: 'screen-home', sel: '[data-go="screen-web"]',
      text: 'بعد ما تكمّل البيانات اضغط «تجميع» — التطبيق بيتبني على الموبايل نفسه.' },
    { screen: 'screen-home', sel: '[data-go="screen-projects"]',
      text: 'لما البناء يخلص: «تثبيت» يثبّت التطبيق على طول، و«حفظ» يحفظه ملف APK. وكل تطبيقاتك محفوظة هنا في «المشاريع».' },
    { screen: 'screen-home', sel: '#home-gem',
      text: 'الاشتراك من هنا: باقات أسبوعية وشهرية وسنوية. الحساب المجاني بيعمل 5 تطبيقات من غير تحديثات.' }
  ],
  en: [
    { screen: 'screen-login', sel: '#login-switch',
      text: 'Hi! I am the MT APK helper. First step: tap "Create a new account" and sign up. The app does not work without an account.' },
    { screen: 'screen-home', sel: '[data-go="screen-web"]',
      text: 'Start your first app here: "Website to app". Type the app name, paste the website link and pick an icon.' },
    { screen: 'screen-home', sel: '[data-go="screen-html"]',
      text: 'If you already have an HTML file, make it an app from here: "HTML to app".' },
    { screen: 'screen-home', sel: '[data-go="screen-web"]',
      text: 'When the form is filled in, press "Build" — the app is built on the phone itself.' },
    { screen: 'screen-home', sel: '[data-go="screen-projects"]',
      text: 'When the build finishes, "Install" puts the app on the phone and "Save" keeps it as an APK file. All your apps are kept here in "Projects".' },
    { screen: 'screen-home', sel: '#home-gem',
      text: 'Subscriptions live here: weekly, monthly and yearly. A free account makes 5 apps with no updates.' }
  ]
};
var guideAll = [], guideSteps = [], guideIndex = 0, guideOffset = 0;
var guideOn = false, guideWaiting = false, guideTyping = null, guideTicker = null, guideIdle = null;

/** The phone's language when the app supports it, otherwise the app's own language. */
function guideLang() {
  var device = String((boot && boot.deviceLang) || '');
  return device === 'ar' || device === 'en' ? device : lang;
}
function guideSeen() {
  try { return localStorage.getItem('guide') === 'done'; } catch (e) { return false; }
}
function guideMark() {
  try { localStorage.setItem('guide', 'done'); } catch (e) { /* no storage: it shows again next time */ }
}

/** phase: 'login' (the account step) or 'home' (everything after it). */
function guideStart(phase) {
  guideAll = GUIDE[guideLang()] || GUIDE.ar;
  guideSteps = guideAll.filter(function (s) { return phase === 'login' ? s.screen === 'screen-login' : s.screen !== 'screen-login'; });
  if (!guideSteps.length) return;
  guideOffset = phase === 'login' ? 0 : guideAll.length - guideSteps.length;
  guideIndex = 0;
  guideOn = true;
  guideWaiting = false;
  // the frame follows the button while the screen settles (fonts, scrolling); it stops with the guide
  clearInterval(guideTicker);
  guideTicker = setInterval(guidePlace, 300);
  $('guide').classList.add('on');
  $('guide-skip').textContent = t('guideSkip');
  guideShow();
}

function guideShow() {
  var step = guideSteps[guideIndex];
  if (!step) return guideEnd();
  if (step.screen && !$(step.screen).classList.contains('active')) navigateTo(step.screen);
  var el = document.querySelector(step.sel);
  if (!el) { guideIndex++; return guideShow(); }
  $('guide-count').textContent = (guideOffset + guideIndex + 1) + ' / ' + guideAll.length;
  var last = guideIndex === guideSteps.length - 1;
  // the account step hands over to the app itself: after it the guide waits for the sign-up
  $('guide-next').textContent = !last ? t('guideNext') : (step.screen === 'screen-login' ? t('guideNext') : t('guideDone'));
  try { el.scrollIntoView({ block: 'center' }); } catch (e) { el.scrollIntoView(); }
  setTimeout(guidePlace, 60);
  setTimeout(guidePlace, 400);
  setTimeout(guidePlace, 900);
  guideAwake();
  guideType(step.text);
}

/** The robot smiles again on any action, and gives up after 15 seconds of nothing. */
function guideAwake() {
  $('guide-bot').classList.remove('cry');
  clearTimeout(guideIdle);
  guideIdle = setTimeout(function () { if (guideOn) $('guide-bot').classList.add('cry'); }, 15000);
}

/** The robot talks: its line types itself out, one letter at a time. */
function guideType(text) {
  clearTimeout(guideTyping);
  var box = $('guide-text');
  box.textContent = '';
  var i = 0;
  function letter() {
    if (!guideOn) return;
    box.textContent = text.slice(0, ++i);
    if (i < text.length) guideTyping = setTimeout(letter, 18);
  }
  letter();
}

/** Puts the frame on the thing it talks about, the bubble on the other half, and the robot beside it. */
function guidePlace() {
  if (!guideOn) return;
  var step = guideSteps[guideIndex];
  var el = step && document.querySelector(step.sel);
  if (!el) return;
  var r = el.getBoundingClientRect();
  var spot = $('guide-spot'), card = $('guide-card');
  var left = Math.max(4, r.left - 6);
  var right = Math.min(window.innerWidth - 4, r.left + r.width + 6);
  var top = Math.max(4, r.top - 6);
  var bottom = Math.min(window.innerHeight - 4, r.top + r.height + 6);
  spot.style.left = left + 'px';
  spot.style.top = top + 'px';
  spot.style.width = Math.max(40, right - left) + 'px';
  spot.style.height = Math.max(24, bottom - top) + 'px';
  if (r.top < window.innerHeight / 2) { card.style.top = 'auto'; card.style.bottom = '14px'; }
  else { card.style.bottom = 'auto'; card.style.top = '14px'; }
  guidePlaceBot(left, top, right, bottom);
}

/** The robot stands just above the frame (below it when there is no room), and walks there. */
function guidePlaceBot(left, top, right, bottom) {
  var bot = $('guide-bot'), size = 56, gap = 6;
  var x = (left + right) / 2 - size / 2;
  var y = top - size - gap;
  if (y < 8) y = bottom + gap;
  x = Math.max(8, Math.min(window.innerWidth - size - 8, x));
  y = Math.max(8, Math.min(window.innerHeight - size - 8, y));
  bot.style.left = x + 'px';
  bot.style.top = y + 'px';
}

function guideNext() {
  guideIndex++;
  if (guideIndex < guideSteps.length) return guideShow();
  if (guideSteps[0].screen === 'screen-login') return guideWait(); // the rest comes after signing up
  guideEnd();
}

/** Closes the bubble after the account step but keeps the guide going for after the sign-up. */
function guideWait() {
  guideOn = false;
  guideWaiting = true;
  clearTimeout(guideTyping);
  clearTimeout(guideIdle);
  clearInterval(guideTicker);
  $('guide').classList.remove('on');
}

/** Skip and the last step do the same thing: close it for good. */
function guideEnd() {
  guideOn = false;
  guideWaiting = false;
  clearTimeout(guideTyping);
  clearTimeout(guideIdle);
  clearInterval(guideTicker);
  $('guide').classList.remove('on');
  $('guide-bot').classList.remove('cry');
  guideMark();
}

// any touch or click on the guide (the frame, the bubble, the buttons) brings the smile back
['mousedown', 'touchstart', 'click'].forEach(function (ev) {
  $('guide').addEventListener(ev, function () { if (guideOn) guideAwake(); });
});
$('guide-text').addEventListener('click', function () {
  if (!guideOn || !guideSteps[guideIndex]) return;
  clearTimeout(guideTyping);
  $('guide-text').textContent = guideSteps[guideIndex].text;
});
$('guide-skip').addEventListener('click', guideEnd);
$('guide-next').addEventListener('click', guideNext);
$('open-guide').addEventListener('click', function () { guideStart('home'); });
window.addEventListener('resize', guidePlace);
window.addEventListener('load', guidePlace);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (guideOn) guidePlace(); });
document.addEventListener('scroll', function () { if (guideOn) guidePlace(); }, true);

if (bridge) {
  var info = boot;
  lang = info.lang; theme = info.theme;
  $('app-version').textContent = 'v' + info.version;
  user = info.user;
}
applySettings();
// the guide is for a new user only: no account yet, and never seen before
if (!user && !guideSeen()) setTimeout(function () { guideStart('login'); }, 2400);
if (!user) navigateTo('screen-login');
else {
  navigateTo('screen-home');
  api('GET', '/auth/me', null, function (error, data) {
    // offline keeps the saved session; a rejected one is handled in onApi
    if (!error) { user = { name: data.username, admin: data.admin }; accountLabels(); bridge.sync(); loadBilling(); }
  });
}
setTimeout(function () {
  $('splash').classList.add('done');
  setTimeout(function () { $('splash').classList.add('hidden'); }, 400);
}, 1800);
