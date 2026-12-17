'use strict';
var $ = function (id) { return document.getElementById(id); };
var all = function (q, fn) { Array.prototype.forEach.call(document.querySelectorAll(q), fn); };
var bridge = window.Android; // provided by MainActivity

var T = {
  ar: {
    login: 'تسجيل الدخول', signin: 'دخول', signup: 'إنشاء حساب جديد', register: 'إنشاء الحساب', haveAccount: 'عندي حساب',
    username: 'اسم المستخدم', password: 'كلمة المرور', account: 'الحساب', users: 'المستخدمون', logout: 'تسجيل الخروج',
    oldPass: 'كلمة المرور الحالية', newPass: 'كلمة المرور الجديدة', changePass: 'تغيير كلمة المرور', passChanged: 'تم تغيير كلمة المرور',
    allowSignup: 'السماح بإنشاء حسابات جديدة', addUser: 'إضافة مستخدم', add: 'إضافة', added: 'تمت الإضافة',
    block: 'إيقاف', unblock: 'تفعيل', blocked: 'موقوف', adminTag: 'أدمن',
    wrong_login: 'اسم المستخدم أو كلمة المرور غير صحيحة', disabled: 'الحساب موقوف', limit: 'محاولات كثيرة، جرّب لاحقاً',
    closed: 'إنشاء الحسابات مغلق حالياً', bad_username: 'اسم المستخدم من 3 إلى 20: حروف إنجليزية صغيرة وأرقام و _ .',
    bad_password: 'كلمة المرور 6 أحرف على الأقل', taken: 'اسم المستخدم مستخدم', wrong_password: 'كلمة المرور الحالية غير صحيحة',
    offline: 'تعذر الاتصال بالسيرفر، تأكد من الإنترنت', sessionEnded: 'انتهت الجلسة، سجل الدخول مرة أخرى',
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
    login: 'Sign in', signin: 'Sign in', signup: 'Create a new account', register: 'Create account', haveAccount: 'I have an account',
    username: 'Username', password: 'Password', account: 'Account', users: 'Users', logout: 'Sign out',
    oldPass: 'Current password', newPass: 'New password', changePass: 'Change password', passChanged: 'Password changed',
    allowSignup: 'Allow new sign-ups', addUser: 'Add user', add: 'Add', added: 'Added',
    block: 'Block', unblock: 'Unblock', blocked: 'Blocked', adminTag: 'Admin',
    wrong_login: 'Wrong username or password', disabled: 'This account is blocked', limit: 'Too many attempts, try later',
    closed: 'Sign-ups are closed', bad_username: 'Username: 3 to 20 of a-z, 0-9, _ and .',
    bad_password: 'Password needs at least 6 characters', taken: 'Username is taken', wrong_password: 'Current password is wrong',
    offline: 'Cannot reach the server, check the internet', sessionEnded: 'Session ended, sign in again',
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

function navigateTo(id) {
  all('.screen-view', function (e) { e.classList.toggle('active', e.id === id); });
}

/** Called by the Android back button. */
function goBack() {
  if (!$('dialog').classList.contains('hidden')) {
    if ($('spinner').classList.contains('hidden')) closeDialog();
    return true;
  }
  if ($('screen-home').classList.contains('active') || $('screen-login').classList.contains('active')) return false;
  if ($('screen-admin').classList.contains('active')) { navigateTo('screen-settings'); return true; }
  navigateTo(editing && ($('screen-html').classList.contains('active') || $('screen-web').classList.contains('active'))
    ? 'screen-projects' : 'screen-home');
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
}

function signOut() {
  bridge.signOut();
  user = null;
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
  api('POST', registering ? '/auth/register' : '/auth/login',
    { username: $('login-user').value.trim().toLowerCase(), password: $('login-pass').value }, function (error, data) {
      button.disabled = false;
      if (error) { showToast(t(error)); return; }
      user = { name: data.username, admin: data.admin };
      $('login-pass').value = '';
      registering = false;
      accountLabels();
      navigateTo('screen-home');
      bridge.sync();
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

// ---------- admin ----------
function loadUsers() {
  api('GET', '/admin/users', null, function (error, data) {
    if (error) { showToast(t(error)); return; }
    $('admin-signup').checked = data.registration;
    var list = $('user-list');
    list.textContent = '';
    data.users.forEach(function (u) {
      var card = element('div', 'bg-surface/90 border border-borderSubtle rounded-2xl p-3 flex items-center gap-2');
      var info = element('div', 'min-w-0 flex-1');
      info.appendChild(element('p', 'text-sm font-mono font-bold text-ink truncate', u.username));
      if (u.admin || u.disabled) info.appendChild(element('p', 'text-xs text-brand', t(u.admin ? 'adminTag' : 'blocked')));
      card.appendChild(info);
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
        card.appendChild(toggle); card.appendChild(del);
      }
      list.appendChild(card);
    });
  });
}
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
  htmlFile = null;
  $('html-file-input').value = '';
  $(prefix + '-icon-input').value = '';
  $(prefix + '-name').value = project ? project.appName : '';
  $(prefix + '-pkg').value = project ? project.packageName : '';
  $(prefix + '-pkg').readOnly = !!project;
  $(prefix + '-pkg').classList.toggle('opacity-60', !!project);
  $(prefix + '-vname').value = project ? project.versionName : '1.0';
  $(prefix + '-vcode').value = project ? project.versionCode + 1 : 1;
  $(prefix + '-auto').checked = project ? project.autoUpdate : true;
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
  htmlLabels();
  navigateTo('screen-' + prefix);
  all('#screen-' + prefix + ' > div', function (e) { e.scrollTop = 0; });
}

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
    edit.addEventListener('click', function () { openForm(p.type === 'url' ? 'web' : 'html', p); });
    var armed = false;
    del.addEventListener('click', function () {
      if (!armed) { armed = true; del.textContent = t('confirmDel'); return; }
      del.disabled = true;
      bridge.deleteProject(p.id);
    });
    row.appendChild(edit); row.appendChild(del);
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
  return spec;
}

/** Called from Android. error is a key of T or a technical message. */
function onBuilt(error, fileName, note) {
  if (!error) {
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
  var b = e.target.closest('[data-go],[data-open],[data-shape],[data-set],[data-build]');
  if (!b) return;
  var d = b.dataset;
  if (d.go === 'screen-html') openForm('html', null);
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

if (bridge) {
  var info = JSON.parse(bridge.info());
  lang = info.lang; theme = info.theme;
  $('app-version').textContent = 'v' + info.version;
  user = info.user;
}
applySettings();
if (!user) navigateTo('screen-login');
else api('GET', '/auth/me', null, function (error, data) {
  // offline keeps the saved session; a rejected one is handled in onApi
  if (!error) { user = { name: data.username, admin: data.admin }; accountLabels(); bridge.sync(); }
});
setTimeout(function () {
  $('splash').classList.add('done');
  setTimeout(function () { $('splash').classList.add('hidden'); }, 400);
}, 1800);
