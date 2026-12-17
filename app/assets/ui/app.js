'use strict';
var $ = function (id) { return document.getElementById(id); };
var all = function (q, fn) { Array.prototype.forEach.call(document.querySelectorAll(q), fn); };
var bridge = window.Android; // provided by MainActivity

var T = {
  ar: {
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
  if (htmlFile) $('html-file-status').textContent = htmlFile.name;
  if (bridge) bridge.saveSettings(lang, theme);
}

function navigateTo(id) {
  all('.screen-view', function (e) { e.classList.toggle('active', e.id === id); });
}

/** Called by the Android back button. */
function goBack() {
  if (!$('dialog').classList.contains('hidden')) {
    if ($('spinner').classList.contains('hidden')) closeDialog();
    return true;
  }
  if ($('screen-home').classList.contains('active')) return false;
  navigateTo('screen-home');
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
    var status = $('html-file-status');
    status.removeAttribute('data-i18n');
    status.textContent = file.name;
    status.classList.remove('text-muted');
    status.classList.add('text-emerald-500', 'font-mono');
  };
  reader.readAsDataURL(file);
});

// ---------- build ----------
function openDialog(title, text, done) {
  $('dialog-title').textContent = title;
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
  return spec;
}

/** Called from Android. error is a key of T or a technical message. */
function onBuilt(error, fileName) {
  if (!error) { openDialog(t('ready'), fileName, true); return; }
  closeDialog();
  showToast(T[lang][error] || t('failed') + ': ' + error);
}

document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-go],[data-open],[data-shape],[data-set],[data-build]');
  if (!b) return;
  var d = b.dataset;
  if (d.go) navigateTo(d.go);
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

if (bridge) {
  var info = JSON.parse(bridge.info());
  lang = info.lang; theme = info.theme;
  $('app-version').textContent = 'v' + info.version;
}
applySettings();
