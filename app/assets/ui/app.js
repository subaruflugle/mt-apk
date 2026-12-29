'use strict';
var $ = function (id) { return document.getElementById(id); };
var all = function (q, fn) { Array.prototype.forEach.call(document.querySelectorAll(q), fn); };
var raw = window.Android, bridge = null, boot = {};
if (raw) {
  // The native side hands its secret to this page once; the preview frame cannot get it.
  boot = JSON.parse(raw.info());
  bridge = {};
  ['saveSettings', 'build', 'api', 'signOut', 'sync', 'projects', 'deleteProject', 'install', 'save', 'device',
   'openUrl', 'projectHtml', 'saveDraft', 'loadDraft', 'whistle', 'ai', 'updateInfo', 'installUpdate'].forEach(function (name) {
    bridge[name] = function () { return raw[name].apply(raw, [boot.secret].concat([].slice.call(arguments))); };
  });
}

var T = {
  ar: {
    plans: 'الاشتراكات', freePlan: 'مجاني', plan_week: 'اشتراك أسبوعي', plan_month: 'اشتراك شهري', plan_year: 'اشتراك سنوي',
    short_week: 'أسبوعي', short_month: 'شهري', short_year: 'سنوي', cancelSub: 'إلغاء الاشتراك', current: 'اشتراكك الحالي',
    buildsUsed: 'التطبيقات المنشأة', expiresOn: 'ينتهي في', subOnly: 'هذه الميزة للمشتركين فقط',
    feat_builds: 'إنشاء {n} تطبيق في اليوم', feat_ai_day: 'المساعد: {n} في اليوم', feat_sites: '{n} مواقع', feat_update: 'تحديث تطبيقات HTML والمشاريع والتحديث التلقائي', feat_badge: 'شارة مميزة بجانب اسمك',
    freeFeat: 'المجاني: 5 تطبيقات، موقعين، واستخدام واحد للمساعد في الأسبوع، بدون تحديثات',
    plansNote: 'اضغط على الباقة لمحادثة الأدمن على واتساب، وابعت له اسم المستخدم بعد الدفع ليفعّل اشتراكك. عند انتهاء الاشتراك تُلغى المزايا.',
    waMessage: 'مرحباً، أريد الاشتراك في الباقة ({plan}) بسعر {price}.\nاسم المستخدم: {user}',
    phone: 'رقم الهاتف', phoneLabel: 'الهاتف', bad_phone: 'اكتب رقم هاتف صحيح', device_used: 'هذا الجهاز عليه حساب بالفعل',
    phone_used: 'رقم الهاتف مستخدم في حساب آخر', err_sub: 'تحديث التطبيقات للمشتركين فقط',
    err_quota: 'وصلت للحد الأقصى لإنشاء التطبيقات، اشترك للمزيد',
    err_quota_day: 'خلصت حصتك من إنشاء التطبيقات النهاردة، وبتتجدد بكرة',
    orientation: 'اتجاه الشاشة', portrait: 'طولي', landscape: 'عرضي', auto: 'تلقائي',
    addAds: 'إضافة إعلانات', addAdsHint: 'AdMob أو Start.io — للمشتركين فقط', adsAppId: 'معرّف التطبيق (App ID)',
    adsBanner: 'إعلان بانر', adsInter: 'إعلان بيني (ملء الشاشة)', adsRewarded: 'إعلان بمكافأة (يظهر عند استدعاء MTAds.showRewarded())',
    adsRewardedHint: 'في كود الصفحة: MTAds.showRewarded() ثم window.onMTReward = function(){ ... } لتعطي المكافأة',
    adsOn: 'مفعّل', adsTop: 'أعلى', adsBottom: 'أسفل', adsEvery: 'كل كم دقيقة (0 = عند الفتح فقط)',
    adsNote: 'المعرّفات من حسابك في AdMob أو Start.io. استخدم معرّفات حقيقية فقط عند النشر.',
    err_ads: 'بيانات الإعلانات ناقصة أو غير صحيحة (معرّف التطبيق وإعلان واحد على الأقل)',
    err_ads_sub: 'الإعلانات للمشتركين فقط', err_ads_missing: 'قالب الإعلانات غير موجود في هذا الإصدار',
    err_template: 'مش قادر أفتح قوالب التطبيق. نزّل النسخة من جديد.',
    addNotify: 'إشعارات (فايربيز)', addNotifyHint: 'بتطبيق فايربيز بتاعك — إشعار حقيقي بيوصل',
    notifyPick: 'ارفع google-services.json', notifyPaste: 'أو الصق القيم بنفسك',
    notifyNone: 'مفيش ملف لسه — ارفع الملف أو الصق القيم.',
    notifyReady: 'تمام، مشروع {p} جاهز.',
    notifyAppId: 'معرّف التطبيق (App ID)', notifyKey: 'مفتاح API', notifyProject: 'اسم المشروع (Project ID)',
    notifySender: 'رقم المشروع (Sender ID)',
    notifyApi: 'في كود صفحتك: MTNotify.getToken() ترجّع التوكن، وwindow.onMTToken(token) بتتنادى لما يوصل.',
    notifyHelp: 'مش عارف تجيب الملف؟', notifyOpen: 'افتح فايربيز',
    notifyStep1: '١. اعمل مشروع فايربيز من console.firebase.google.com — ببلاش.',
    notifyStep2: '٢. جوّاه: Add app ← Android، وحط الباكدج اللي تحت ده بالظبط.',
    notifyStep3: '٣. بعد ما تسجّل التطبيق، نزّل google-services.json من إعدادات المشروع ← Your apps.',
    notifyStep4: '٤. ارفع الملف هنا، أو الصق القيم اللي جواه.',
    notifyHelpPkg: 'اكتب الباكدج في النموذج الأول، وهو اللي هتحطه في فايربيز.',
    protectFile: 'حماية الملف', protectHint: 'ملف HTML يتشفر جوه التطبيق، فمش بيبان في MT Manager',
    protectHintWeb: 'تطبيق الموقع مالوش ملف محلي، فالحماية هنا بتمنع أي نسخة معدّلة من التطبيق إنها تشتغل',
    protectQ: 'تحب أحمي الملف؟ لو حد عدّل التطبيق ووقّعه من جديد مش هيشتغل.',
    protectNote: 'الصفحة بتتشفر جوه التطبيق وبتشتغل زي ما هي. بيمنع اللي بيفك الـAPK ويبص، مش اللي بيفك الكود.',
    protectNoteWeb: 'بيتحقق إن التطبيق هو نسختك، وأي نسخة معدّلة بتقفل. مفيش ملف بيتشفر هنا.',
    err_protect: 'مش قادر أحمي الملف. جرّب تاني.',
    notifyBad: 'الملف ده مش google-services.json صالح.',
    notifyPkg: 'الملف لمشروع مسجّل باسم {found}، مش {wanted}. ضيف الباكدج بتاعك في فايربيز ونزّل الملف تاني.',
    notifyIncomplete: 'الملف ناقص: لازم يكون فيه app id ومفتاح API وproject.',
    aiNotify: 'الإشعارات محتاجة ملف فايربيز بتاعك: ارفعه تحت واضغط تجميع.',
    err_notify: 'بيانات فايربيز ناقصة أو مش صح.',
    err_notify_appid: 'معرّف التطبيق في فايربيز مش صح، شكله 1:1234567890:android:abc.',
    err_notify_key: 'مفتاح API مش صح، بيبدأ بـ AIza.',
    err_notify_project: 'اسم المشروع (project id) مش صح.',
    err_notify_sender: 'رقم المشروع (sender id) مش صح.',
    err_notify_pkg: 'الباكدج اللي في الملف مش نفس باكدج التطبيق.',
    err_notify_missing: 'النسخة دي من MT APK مفيهاش قالب الإشعارات.',
    editorTitle: 'محرر HTML', editorSub: 'اكتب الكود وشاهد المعاينة', tabCode: 'الكود', tabPreview: 'المعاينة',
    openFile: 'فتح ملف', template: 'قالب', toApp: 'تجميع', code: 'الكود',
    login: 'تسجيل الدخول', signin: 'دخول', signup: 'إنشاء حساب جديد', register: 'إنشاء الحساب', haveAccount: 'عندي حساب',
    username: 'اسم المستخدم', password: 'كلمة المرور', account: 'الحساب', users: 'المستخدمون', logout: 'تسجيل الخروج',
    search: 'بحث بالاسم أو الهاتف أو الجهاز', devices: 'أجهزة بدون حساب', lastSeen: 'آخر ظهور', notRegistered: 'لم يسجل حساب', noDevices: 'لا توجد أجهزة بدون حساب',
    guide: 'دليل الاستخدام', guideSkip: 'تخطي', guideNext: 'التالي', guideDone: 'تم',
    assistant: 'المساعد', aiQuota: 'المتبقي لك هذا الأسبوع: {left} من {limit} (بناء {builds} · تعديل {updates}) · بيتجدد {date}',
    aiQuotaDay: 'المتبقي لك النهاردة: {left} من {limit} (بناء {builds} · تعديل {updates}) · بيتجدد بكرة',
    aiQuotaSplit: 'بناء: {buildsLeft} من {buildsLimit} · تعديل: {updatesLeft} من {updatesLimit} · بيتجدد بكرة',
    aiPrivacy: 'الروبوت بيرقص لما يلاقي موسيقى شغالة على الجهاز — مش بيسمع ولا بيسجل حاجة.',
    aiBuild: 'ابنِ التطبيق', aiIdeaPh: 'اكتب فكرتك: تطبيق، لعبة، أو موقع، وإيه اللي عايزه فيها.',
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
    projects: 'المشاريع', projectsSub: 'كل تطبيقاتك محفوظة في حسابك',
    newSiteCard: 'إنشاء موقع', newSiteCardSub: 'موقع كامل بلينك وصفحة مالك خاصة',
    siteTitle: 'إنشاء موقع', sitePick: 'اختار شكل الموقع', sitePickBad: 'اختار قالب الأول',
    siteTplApp: 'موقع يعرض تطبيق', siteTplAppSub: 'صفحة لتطبيقك فيها اللينك والتحميل',
    siteTplStore: 'متجر منتجات', siteTplStoreSub: 'منتجات بصور وأسعار وصفحة لكل منتج',
    siteTplPosts: 'موقع منشورات', siteTplPostsSub: 'منشورات ومقالات مرتبة تحت بعض',
    siteTplFiles: 'موقع رفع ملفات', siteTplFilesSub: 'ارفع ملف وخد لينك تحميل، زي ميديا فاير',
    siteNameLabel: 'الاسم الظاهر على الموقع', siteNamePh: 'مثال: مجلة سطر', siteNameHint: 'ده اللي هيظهر في العنوان وعلى صفحة المالك.',
    siteDomainLabel: 'اسم الدومين', siteDomainHint: 'حروف إنجليزي صغيرة وأرقام وشرطات، ويبدأ وينتهي بحرف أو رقم.',
    siteDomainBad: 'الدومين لازم ٣–٤٠ حرف: حروف إنجليزي صغيرة وأرقام وشرطات، ويبدأ وينتهي بحرف أو رقم.',
    siteAdminHead: 'حساب الأدمن', siteUserPh: 'اسم المستخدم', sitePassPh: 'كلمة المرور',
    siteAdminHint: 'الباسورد ده هو اللي هتدخل بيه لوحة المالك، واسم المستخدم admin دايمًا. متنساهوش.',
    siteNext: 'التالي', siteCreate: 'إنشاء الموقع', siteDoneHead: 'الموقع جاهز',
    siteLinkLabel: 'الرابط', siteAdminLabel2: 'لوحة المالك', siteWait: 'بجهّز الموقع…',
    openSite: 'افتح الموقع', openAdmin: 'لوحة المالك', againSite: 'موقع تاني',
    siteUserFixed: 'اسم المستخدم ثابت', mySites: 'مواقعي', noSites: 'مفيش مواقع لسه.',
    siteOpen: 'افتح', siteEdit: 'تعديل', siteDel: 'مسح', siteConfirmDel: 'متأكد؟',
    siteRename: 'تغيير الاسم', siteRenameWarn: 'تغيير الاسم بياخد استخدام من حصة المساعد. اللينك مش هيتغير.',
    siteRenameSave: 'حفظ', siteRenameCancel: 'إلغاء', siteRenameDone: 'الاسم اتغيّر، واللينك زي ما هو.', siteRenameFail: 'الاسم ماتغيّرش، جرّب تاني.',
    siteDeleted: 'الموقع اتمسح خلاص.', siteDelFail: 'المسح فشل، جرّب تاني.', siteLoadFail: 'مش قادر أجيب المواقع دلوقتي.', noProjects: 'لا توجد مشاريع بعد. أي تطبيق تصنعه يظهر هنا.',
    sync_later: 'سيُحفظ في حسابك عند توفر الإنترنت',
    updateTitle: 'تحديث المشروع', edit: 'تحديث', del: 'حذف', confirmDel: 'اضغط مرة أخرى للحذف',
    newVersionTitle: 'هناك تحديث جديد',
    newVersionBody: 'فيه نسخة أحدث من MT APK. تحدّث دلوقتي والتطبيق هيتحدّث في مكانه، أو افتح الموقع تحمّلها منه.',
    newVersionDirect: 'تحديث مباشر',
    newVersionSite: 'من الموقع',
    newVersionLater: 'بعدين',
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
    pState: 'حالة الشبكة', pCam: 'الكاميرا', pMic: 'الميكروفون', pLoc: 'الموقع',
    pNotif: 'الإشعارات', pCalls: 'المكالمات', pBt: 'البلوتوث', pContacts: 'جهات الاتصال',
    pNetWifi: 'الشبكة والواي فاي', pFiles: 'الملفات', pStore: 'التخزين',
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
    feat_builds: 'Create {n} apps a day', feat_ai_day: 'Assistant: {n} a day', feat_sites: '{n} websites', feat_update: 'Update HTML apps and projects, plus automatic updates', feat_badge: 'A badge next to your name',
    freeFeat: 'Free: 5 apps, 2 websites, one assistant use a week, no updates',
    plansNote: 'Tap a plan to chat with the admin on WhatsApp and send your username after paying. The plan is activated for you, and its features end when it expires.',
    waMessage: 'Hello, I want to subscribe to the {plan} for {price}.\nUsername: {user}',
    phone: 'Phone number', phoneLabel: 'Phone', bad_phone: 'Enter a valid phone number', device_used: 'This device already has an account',
    phone_used: 'This phone number is used by another account', err_sub: 'Updating apps is for subscribers only',
    err_quota: 'You reached the limit of apps you can create, subscribe for more',
    err_quota_day: 'You reached today\'s app limit; it comes back tomorrow',
    orientation: 'Screen orientation', portrait: 'Portrait', landscape: 'Landscape', auto: 'Auto',
    addAds: 'Add ads', addAdsHint: 'AdMob or Start.io — subscribers only', adsAppId: 'App ID',
    adsBanner: 'Banner ad', adsInter: 'Interstitial ad (full screen)', adsRewarded: 'Rewarded ad (shown by MTAds.showRewarded())',
    adsRewardedHint: 'In the page code: call MTAds.showRewarded(), then set window.onMTReward = function(){ ... } to give the reward',
    adsOn: 'On', adsTop: 'Top', adsBottom: 'Bottom', adsEvery: 'Every how many minutes (0 = only when opened)',
    adsNote: 'Take the ids from your AdMob or Start.io account. Use real ids only when you publish.',
    err_ads: 'The ads settings are incomplete or wrong (App ID and at least one ad)',
    err_ads_sub: 'Ads are for subscribers only', err_ads_missing: 'This version has no ads template',
    err_template: 'Could not open the app templates. Download the app again.',
    addNotify: 'Notifications (Firebase)', addNotifyHint: 'With your own Firebase project — a real push',
    notifyPick: 'Upload google-services.json', notifyPaste: 'Or paste the values',
    notifyNone: 'No file yet — upload it or paste the values.',
    notifyReady: 'Ready: project {p}.',
    notifyAppId: 'App ID', notifyKey: 'API key', notifyProject: 'Project ID', notifySender: 'Sender ID',
    notifyApi: 'In your page: MTNotify.getToken() returns the token, and window.onMTToken(token) is called when it arrives.',
    notifyHelp: 'Not sure how to get the file?', notifyOpen: 'Open Firebase',
    notifyStep1: '1. Create a Firebase project at console.firebase.google.com — free.',
    notifyStep2: '2. In it: Add app, then Android, and use exactly this package.',
    notifyStep3: '3. After registering, download google-services.json from project settings, Your apps.',
    notifyStep4: '4. Upload it here, or paste the values from it.',
    notifyHelpPkg: 'Type the package in the form first; that is what you register in Firebase.',
    protectFile: 'Protect the file', protectHint: 'The HTML is encrypted inside the app, so it is not readable in MT Manager',
    protectHintWeb: 'A website app has no local file, so this only stops an edited copy of the app from running',
    protectQ: 'Shall I protect the file? A copy that is edited and signed again will not run.',
    protectNote: 'The page is encrypted inside the app and works exactly as before. It stops someone who unpacks the APK and looks, not someone who takes the code apart.',
    protectNoteWeb: 'It checks that the app is your own build, and an edited copy closes. No file is encrypted here.',
    err_protect: 'Could not protect the file. Try again.',
    notifyBad: 'That is not a valid google-services.json.',
    notifyPkg: 'The file is for {found}, not {wanted}. Add your package in Firebase and download it again.',
    notifyIncomplete: 'The file is missing the app id, the API key or the project.',
    aiNotify: 'Notifications need your own Firebase file: upload it below and press Build.',
    err_notify: 'The Firebase values are incomplete or wrong.',
    err_notify_appid: 'The Firebase app id is wrong; it looks like 1:1234567890:android:abc.',
    err_notify_key: 'The API key is wrong; it starts with AIza.',
    err_notify_project: 'The project id is wrong.',
    err_notify_sender: 'The sender id is wrong.',
    err_notify_pkg: 'The package in the file is not this app\'s package.',
    err_notify_missing: 'This version of MT APK has no notifications template.',
    editorTitle: 'HTML editor', editorSub: 'Write code and preview it', tabCode: 'Code', tabPreview: 'Preview',
    openFile: 'Open file', template: 'Template', toApp: 'Build', code: 'Code',
    login: 'Sign in', signin: 'Sign in', signup: 'Create a new account', register: 'Create account', haveAccount: 'I have an account',
    username: 'Username', password: 'Password', account: 'Account', users: 'Users', logout: 'Sign out',
    search: 'Search by name, phone or device', devices: 'Devices without an account', lastSeen: 'Last seen', notRegistered: 'No account yet', noDevices: 'No devices without an account',
    guide: 'How to use the app', guideSkip: 'Skip', guideNext: 'Next', guideDone: 'Done',
    assistant: 'Assistant', aiQuota: 'Left this week: {left} of {limit} (builds {builds} · updates {updates}) · resets {date}',
    aiQuotaDay: 'Left today: {left} of {limit} (builds {builds} · updates {updates}) · resets tomorrow',
    aiQuotaSplit: 'Builds: {buildsLeft} of {buildsLimit} · Updates: {updatesLeft} of {updatesLimit} · resets tomorrow',
    aiPrivacy: 'The robot only dances when music is playing on the device — it never listens or records.',
    aiBuild: 'Build the app', aiIdeaPh: 'Describe your idea: an app, a game or a website, and what it should do.',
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
    projects: 'Projects', projectsSub: 'All your apps, saved to your account',
    newSiteCard: 'New website', newSiteCardSub: 'A live site with its own admin page',
    siteTitle: 'New website', sitePick: 'Pick the look of the site', sitePickBad: 'Pick a template first',
    siteTplApp: 'App showcase', siteTplAppSub: 'One page for your app with its link and download',
    siteTplStore: 'Product store', siteTplStoreSub: 'Products with pictures, prices and a page each',
    siteTplPosts: 'Posts site', siteTplPostsSub: 'Posts and articles one under the other',
    siteTplFiles: 'File sharing', siteTplFilesSub: 'Upload a file, take a download link, like MediaFire',
    siteNameLabel: 'The name shown on the site', siteNamePh: 'For example: Satr Journal', siteNameHint: 'This is what appears in the title and on the admin page.',
    siteDomainLabel: 'Domain name', siteDomainHint: 'Lowercase letters, numbers and dashes; it starts and ends with a letter or number.',
    siteDomainBad: 'The domain must be 3-40 characters: lowercase letters, numbers and dashes, starting and ending with a letter or number.',
    siteAdminHead: 'Admin account', siteUserPh: 'Username', sitePassPh: 'Password',
    siteAdminHint: 'This password opens the admin page; the username is always admin. Do not forget it.',
    siteNext: 'Next', siteCreate: 'Create the site', siteDoneHead: 'The site is ready',
    siteLinkLabel: 'Link', siteAdminLabel2: 'Admin page', siteWait: 'Setting the site up…',
    openSite: 'Open the site', openAdmin: 'Admin page', againSite: 'Another site',
    siteUserFixed: 'the username is fixed', mySites: 'My websites', noSites: 'No websites yet.',
    siteOpen: 'Open', siteEdit: 'Edit', siteDel: 'Delete', siteConfirmDel: 'Sure?',
    siteRename: 'Change the name', siteRenameWarn: 'Changing the name uses one assistant use. The link stays the same.',
    siteRenameSave: 'Save', siteRenameCancel: 'Cancel', siteRenameDone: 'Name changed; the link is the same.', siteRenameFail: 'The name was not changed, try again.',
    siteDeleted: 'The site is gone.', siteDelFail: 'Delete failed, try again.', siteLoadFail: 'Cannot load the websites now.', noProjects: 'No projects yet. Every app you build shows up here.',
    sync_later: 'Will be saved to your account when online',
    updateTitle: 'Update project', edit: 'Update', del: 'Delete', confirmDel: 'Tap again to delete',
    newVersionTitle: 'A new update is available',
    newVersionBody: 'A newer version of MT APK is out. Update now and it installs in place, or open the site and download it from there.',
    newVersionDirect: 'Update now',
    newVersionSite: 'From the site',
    newVersionLater: 'Later',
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
    pState: 'Network state', pCam: 'Camera', pMic: 'Microphone', pLoc: 'Location',
    pNotif: 'Notifications', pCalls: 'Calls', pBt: 'Bluetooth', pContacts: 'Contacts',
    pNetWifi: 'Network and Wi-Fi', pFiles: 'Files', pStore: 'Storage',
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
var notifyUi = { web: { label: '', bucket: '' }, html: { label: '', bucket: '' } };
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
  if ($('web-notify')) ['web', 'html'].forEach(renderNotify);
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
  { id: 'week', price: '$3', limit: 10, ai: 5, sites: 4 },
  { id: 'month', price: '$11.99', limit: 15, ai: 10, sites: 8 },
  { id: 'year', price: '$39.99', limit: 30, ai: 30, sites: 14 }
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
    [t('feat_builds').replace('{n}', p.limit), t('feat_ai_day').replace('{n}', p.ai),
      t('feat_sites').replace('{n}', p.sites), t('feat_update'), t('feat_badge')].forEach(function (line) {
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
  fillNotify(prefix, project && project.notify);
  $(prefix + '-protect').checked = !!(project && project.protect);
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

// ---------- notifications (the user's own Firebase project) ----------
function renderNotify(p) {
  var on = $(p + '-notify').checked;
  $(p + '-notify-panel').classList.toggle('hidden', !on);
  var v = collectNotify(p) || {};
  var filled = v.appId && v.apiKey && v.projectId && v.senderId;
  $(p + '-notify-state').textContent = filled ? t('notifyReady').replace('{p}', notifyUi[p].label || v.projectId)
    : t('notifyNone');
  var pkg = $(p + '-pkg').value.trim();
  $(p + '-notify-help-pkg').textContent = pkg || t('notifyHelpPkg');
}
function fillNotify(p, config) {
  notifyUi[p] = { label: '', bucket: config ? config.storageBucket || '' : '' };
  $(p + '-notify').checked = !!config;
  $(p + '-notify-appid').value = config ? config.appId || '' : '';
  $(p + '-notify-key').value = config ? config.apiKey || '' : '';
  $(p + '-notify-project').value = config ? config.projectId || '' : '';
  $(p + '-notify-sender').value = config ? config.senderId || '' : '';
  $(p + '-notify-values').classList.add('hidden');
  renderNotify(p);
}
function collectNotify(p) {
  if (!$(p + '-notify').checked) return null;
  return {
    appId: $(p + '-notify-appid').value.trim(), apiKey: $(p + '-notify-key').value.trim(),
    projectId: $(p + '-notify-project').value.trim(), senderId: $(p + '-notify-sender').value.trim(),
    storageBucket: notifyUi[p].bucket || ''
  };
}
/** Null when the panel is off or complete, otherwise the key of the message to show. */
function notifyProblem(p) {
  if (!$(p + '-notify').checked) return null;
  var v = collectNotify(p);
  if (!/^1:\d{6,20}:(android|web):[0-9a-fA-F]{4,64}$/.test(v.appId)) return 'err_notify_appid';
  if (!/^AIza[0-9A-Za-z_\-]{30,50}$/.test(v.apiKey)) return 'err_notify_key';
  if (!/^[a-z0-9][a-z0-9-]{2,40}$/.test(v.projectId)) return 'err_notify_project';
  if (!/^\d{6,20}$/.test(v.senderId)) return 'err_notify_sender';
  var pkg = $(p + '-pkg').value.trim();
  if (notifyUi[p].pkg && pkg && notifyUi[p].pkg !== pkg) return 'err_notify_pkg';
  return null;
}
/** Reads google-services.json and keeps the client that belongs to the package in the form. */
function readGoogleServices(p, text) {
  var json = null;
  try { json = JSON.parse(text); } catch (e) { json = null; }
  var info = json && json.project_info;
  var clients = json && json.client instanceof Array ? json.client : [];
  if (!info || !clients.length) { showToast(t('notifyBad')); return; }
  var wanted = $(p + '-pkg').value.trim(), chosen = null, names = [];
  clients.forEach(function (c) {
    var android = (c && c.client_info && c.client_info.android_client_info) || {};
    var name = android.package_name || '';
    if (name) names.push(name);
    if (!chosen && (name === wanted || (!wanted && clients.length === 1))) chosen = c;
  });
  if (!chosen) {
    showToast(t('notifyPkg').replace('{wanted}', wanted || '—').replace('{found}', names.join('، ') || '—'));
    return;
  }
  var key = chosen.api_key && chosen.api_key[0] && chosen.api_key[0].current_key;
  var appId = chosen.client_info && chosen.client_info.mobilesdk_app_id;
  if (!key || !appId || !info.project_id || !info.project_number) { showToast(t('notifyIncomplete')); return; }
  $(p + '-notify-appid').value = appId;
  $(p + '-notify-key').value = key;
  $(p + '-notify-project').value = info.project_id;
  $(p + '-notify-sender').value = String(info.project_number);
  notifyUi[p] = { pkg: chosen.client_info.android_client_info.package_name || '', bucket: info.storage_bucket || '' };
  $(p + '-notify-values').classList.add('hidden');
  renderNotify(p);
}
['web', 'html'].forEach(function (p) {
  $(p + '-notify').addEventListener('change', function () {
    if (this.checked && boot.notify === false) { this.checked = false; showToast(t('err_notify_missing')); return; }
    renderNotify(p);
  });
  all('[data-nfile="' + p + '"]', function (b) {
    b.addEventListener('click', function () { $(p + '-notify-file').click(); });
  });
  $(p + '-notify-file').addEventListener('change', function () {
    var file = this.files && this.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { readGoogleServices(p, String(reader.result)); };
    reader.readAsText(file);
    this.value = '';
  });
  all('[data-npaste="' + p + '"]', function (b) {
    b.addEventListener('click', function () { $(p + '-notify-values').classList.toggle('hidden'); });
  });
  all('[data-nhelp="' + p + '"]', function (b) {
    b.addEventListener('click', function () { $(p + '-notify-help').classList.toggle('hidden'); });
  });
  all('[data-nopen="' + p + '"]', function (b) {
    b.addEventListener('click', function () {
      // the page where the file is downloaded: project settings, Your apps
      if (bridge) bridge.openUrl('https://console.firebase.google.com/project/_/settings/general');
    });
  });
  ['appid', 'key', 'project', 'sender'].forEach(function (f) {
    $(p + '-notify-' + f).addEventListener('input', function () { renderNotify(p); });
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

/** The websites this account made, each with open, edit and delete. */
function showSites() {
  var box = $('site-list');
  if (!box) return;
  box.textContent = '';
  api('GET', '/sites/mine', null, function (error, data) {
    box.textContent = '';
    if (error || !data || !data.sites) {
      box.appendChild(element('p', 'text-xs text-muted', t(error === 'login' ? 'siteNoLogin' : 'siteLoadFail')));
      return;
    }
    if (!data.sites.length) {
      box.appendChild(element('p', 'text-xs text-muted', t('noSites')));
      return;
    }
    data.sites.forEach(function (site) {
      var card = element('div', 'site-card space-y-2');
      var head = element('div', 'min-w-0');
      head.appendChild(element('h4', 'text-sm font-bold text-ink truncate', site.name));
      var line = element('p', 'text-[11px] font-mono text-muted truncate', site.slug + '.pages.dev');
      line.setAttribute('dir', 'ltr');
      head.appendChild(line);
      card.appendChild(head);
      var row = element('div', 'flex gap-2');
      var open = element('button', 'btn-press flex-1 py-2 rounded-xl bg-brand text-white text-xs font-bold', t('siteOpen'));
      var edit = element('button', 'btn-press flex-1 py-2 rounded-xl bg-card border border-borderSubtle text-ink text-xs font-bold', t('siteEdit'));
      var del = element('button', 'btn-press px-3 py-2 rounded-xl bg-card border border-borderSubtle text-muted text-xs font-bold', t('siteDel'));
      open.type = edit.type = del.type = 'button';
      open.addEventListener('click', function () { if (bridge) bridge.openUrl(site.url); });
      edit.addEventListener('click', function () { if (bridge) bridge.openUrl(site.admin); });
      var armed = false;
      del.addEventListener('click', function () {
        if (!armed) { armed = true; del.textContent = t('siteConfirmDel'); return; }
        del.disabled = true;
        api('DELETE', '/sites/' + site.slug, null, function (e2) {
          showToast(e2 ? t('siteDelFail') : t('siteDeleted'));
          showSites();
        });
      });
      var rename = element('button', 'btn-press px-3 py-2 rounded-xl bg-card border border-borderSubtle text-ink2 text-xs font-bold', t('siteRename'));
      rename.type = 'button';
      rename.addEventListener('click', function () {
        if (card.querySelector('.site-rename')) return;
        var form = element('div', 'site-rename space-y-2');
        var note = element('p', 'text-[11px] text-brand leading-relaxed', t('siteRenameWarn'));
        var input = element('input', 'w-full bg-card border border-borderSubtle rounded-xl px-3 py-2 text-sm text-ink outline-none');
        input.setAttribute('dir', 'auto');
        input.setAttribute('maxlength', '60');
        input.value = site.name;
        var acts = element('div', 'flex gap-2');
        var save = element('button', 'btn-press flex-1 py-2 rounded-xl bg-brand text-white text-xs font-bold', t('siteRenameSave'));
        var cancel = element('button', 'btn-press px-3 py-2 rounded-xl bg-card border border-borderSubtle text-muted text-xs font-bold', t('siteRenameCancel'));
        save.type = cancel.type = 'button';
        save.addEventListener('click', function () {
          var name = input.value.trim();
          if (name.length < 2) { showToast(t('siteNameBad')); return; }
          save.disabled = true;
          api('POST', '/sites/' + site.slug + '/rename', { name: name }, function (e2, d2) {
            showToast(e2 ? (d2 && d2.message ? d2.message : t('siteRenameFail')) : t('siteRenameDone'));
            showSites();
          });
        });
        cancel.addEventListener('click', function () { form.remove(); });
        acts.appendChild(save); acts.appendChild(cancel);
        form.appendChild(note); form.appendChild(input); form.appendChild(acts);
        card.appendChild(form);
      });
      row.appendChild(open); row.appendChild(edit); row.appendChild(rename); row.appendChild(del);
      card.appendChild(row);
      box.appendChild(card);
    });
  });
}

function showProjects() {
  showSites();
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
  // two rows can ask for the same entry (read storage sits in two): the manifest takes it once
  permissions = permissions.filter(function (p, i) { return p && permissions.indexOf(p) === i; });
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
  spec.notify = collectNotify(prefix);
  spec.protect = $(prefix + '-protect').checked; // «حماية الملف»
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
    var problem = notifyProblem(d.build);
    if (problem) { showToast(t(problem)); return; }
    var spec = collect(d.build);
    openDialog(t('building'), '', false);
    bridge.build(JSON.stringify(spec));
  }
});
$('do-install').addEventListener('click', function () { bridge.install(); });
$('do-save').addEventListener('click', function () { bridge.save(); });
$('do-close').addEventListener('click', closeDialog);

// ---------- the assistant: talks, shows the design, then builds the app ----------
var AI_COLORS = [
  { id: 'أزرق', en: 'Blue', css: '#2f6fed' }, { id: 'أحمر', en: 'Red', css: '#e11d48' },
  { id: 'أخضر', en: 'Green', css: '#16a34a' }, { id: 'بنفسجي', en: 'Purple', css: '#7c3aed' },
  { id: 'برتقالي', en: 'Orange', css: '#ea580c' }
];
/** The permissions he can tick by name, each with the manifest entries it really needs. */
/** The three site styles the assistant can build, each with the look it really has. */
var AI_SITES = [
  { id: 'app', ar: 'موقع يعرض تطبيق', en: 'App showcase' },
  { id: 'store', ar: 'متجر منتجات', en: 'Product store' },
  { id: 'posts', ar: 'موقع منشورات', en: 'Posts site' },
  { id: 'files', ar: 'موقع رفع ملفات', en: 'File sharing' }
];
function aiSiteLabel(st) { return lang === 'ar' ? st.ar : st.en; }

var AI_PERMS = [
  { id: 'الإشعارات', en: 'Notifications', list: ['android.permission.POST_NOTIFICATIONS'] },
  { id: 'المكالمات', en: 'Calls', list: ['android.permission.CALL_PHONE', 'android.permission.READ_PHONE_STATE'] },
  { id: 'التخزين', en: 'Storage', list: ['android.permission.READ_MEDIA_IMAGES', 'android.permission.READ_MEDIA_VIDEO', 'android.permission.READ_MEDIA_AUDIO', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE'] },
  { id: 'الميكروفون', en: 'Microphone', list: ['android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS'] },
  { id: 'الكاميرا', en: 'Camera', list: ['android.permission.CAMERA'] },
  { id: 'الموقع', en: 'Location', list: ['android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION'] },
  { id: 'الاهتزاز', en: 'Vibrate', list: ['android.permission.VIBRATE'] },
  { id: 'البلوتوث', en: 'Bluetooth', list: ['android.permission.BLUETOOTH_CONNECT', 'android.permission.BLUETOOTH_SCAN'] },
  { id: 'جهات الاتصال', en: 'Contacts', list: ['android.permission.READ_CONTACTS'] },
  { id: 'الشبكة والواي فاي', en: 'Network and Wi-Fi', list: ['android.permission.ACCESS_NETWORK_STATE', 'android.permission.ACCESS_WIFI_STATE', 'android.permission.CHANGE_WIFI_STATE'] },
  { id: 'الملفات', en: 'Files', list: ['android.permission.MANAGE_EXTERNAL_STORAGE', 'android.permission.READ_EXTERNAL_STORAGE'] }
];

/** Names that are not in the list above, for when he types one himself. */
var AI_PERM_NAMES = [
  { keys: ['الموقع في الخلفية', 'خلفية', 'background'], list: ['android.permission.ACCESS_BACKGROUND_LOCATION'] },
  { keys: ['فلاش', 'flashlight', 'flash'], list: ['android.permission.FLASHLIGHT'] },
  { keys: ['إنترنت', 'انترنت', 'internet'], list: ['android.permission.INTERNET'] },
  { keys: ['تقويم', 'مواعيد', 'calendar'], list: ['android.permission.READ_CALENDAR', 'android.permission.WRITE_CALENDAR'] },
  { keys: ['رسايل', 'رسائل', 'sms'], list: ['android.permission.SEND_SMS', 'android.permission.READ_SMS'] },
  { keys: ['حساس', 'sensor'], list: ['android.permission.BODY_SENSORS'] }
];

function aiPermFrom(said) {
  var text = String(said || '').trim();
  var raw = text.match(/android\.permission\.[A-Za-z_]+/g);
  if (raw && raw.length) return raw;
  var lower = text.toLowerCase();
  var found = [];
  // the longer, more specific names first: "الموقع في الخلفية" is not plain "الموقع"
  AI_PERM_NAMES.forEach(function (p) {
    if (found.length) return;
    for (var i = 0; i < p.keys.length; i++) {
      if (lower.indexOf(p.keys[i]) >= 0) { found = p.list.slice(); return; }
    }
  });
  AI_PERMS.forEach(function (p) {
    if (found.length) return;
    if (lower.indexOf(p.id) >= 0 || lower.indexOf(String(p.en).toLowerCase()) >= 0) found = p.list.slice();
  });
  return found;
}

var AI_IDEAS = {
  ar: ['لعبة', 'لعبة ذاكرة', 'آلة حاسبة', 'قائمة مهام', 'مؤقت'],
  en: ['A game', 'A memory game', 'A calculator', 'A to-do list', 'A timer']
};
var AI_CHANGES = {
  ar: ['زوّد شاشة إعدادات', 'بسّط الشكل', 'غيّر الألوان', 'كبّر الخط'],
  en: ['Add a settings screen', 'Simplify the look', 'Change the colours', 'Bigger text']
};
// the assistant speaks the app's language, never the phone's
var AI_TEXT = {
  ar: {
    hi: 'أهلاً بيك! أنا مساعد MT APK. عايز تعمل إيه النهاردة؟',
    newApp: 'تطبيق جديد', newSite: 'موقع جديد', updateApp: 'تعديل مشروع',
    siteName: 'اسم الموقع إيه؟ هو اللي هيظهر في العنوان وعلى صفحة الأدمن.',
    siteNameBad: 'اكتب اسم من حرفين على الأقل.',
    siteStyle: 'اختار شكل الموقع. التلاتة بيتغيروا من لوحة المالك بعد كده.',
    siteStyleBad: 'اختار واحد من التلاتة اللي تحت.',
    siteUser: 'اسم مستخدم الأدمن؟ حروف إنجليزي وأرقام (٣–٢٠ حرف) — ده اللي هتدخل بيه لوحة المالك.',
    siteUserBad: 'الاسم لازم يكون حروف إنجليزي أو أرقام أو _ ونقطة، من ٣ لـ ٢٠ حرف.',
    sitePass: 'كلمة المرور؟ ٦ أحرف على الأقل. متنساهاش، هي حساب الأدمن بتاعك.',
    sitePassBad: 'كلمة المرور لازم ٦ أحرف على الأقل.',
    siteCreating: 'بجهّز الموقع…',
    siteReady: 'الموقع جاهز.',
    siteAdmin: 'لوحة المالك',
    openSite: 'افتح الموقع', openAdmin: 'لوحة الأدمن', againSite: 'موقع تاني',
    siteFail: 'مش قادر أعمل الموقع دلوقتي. جرّب تاني.',
    siteNoLogin: 'لازم تدخل بحسابك في MT APK الأول عشان أعمل موقع.',
    idea: 'تمام. احكيلي فكرتك: تطبيق ولا لعبة، وإيه اللي المفروض يعمله؟',
    name: 'اسم التطبيق إيه؟ لو مش فارقة معاك اكتب «سيبها عليك».',
    pkgBad: 'الاسم لازم يكون زي com.mtapk.myapp — حروف إنجليزي صغيرة وأرقام ونقط.',
    pkg: 'اسم الباكدج (package)؟ مثال com.mtapk.myapp — أو سيبها عليك.',
    colour: 'اختار لون التطبيق، أو سيبها عليك.',
    perms: 'محتاج صلاحيات؟ دوس على اللي محتاجها، وبعدين «خلصت».',
    permsDone: 'خلصت',
    splash: 'شاشة البداية تتحرك؟',
    size: 'حدد العرض والطول لو عايز (مثال: 360×640)، أو سيبها عليك.',
    ads: 'تحب نحط إعلانات؟',
    notifyQ: 'تحب يبقى فيه إشعارات (فايربيز)؟',
    yes: 'نعم', no: 'لا', you: 'سيبها عليك',
    build: 'عايز ابني',
    project: 'تعدّل أنهي مشروع؟',
    change: 'تحب تغيّر إيه فيه؟',
    auto: 'التحديثات التلقائية تفضل شغالة؟',
    designing: 'ثانية واحدة… بحضّر شكل التصميم.',
    design: 'ده شكل التطبيق. لو عايز تعدّل حاجة اكتبها أو دوس على اللي تحت، ولما تخلص دوس «عايز ابني».',
    designFail: 'مش قادر أحضّر التصميم دلوقتي. جرّب تاني.',
    changeAsk: 'تحب أغيّر إيه في الشكل؟',
    building: 'ببني التطبيق',
    buildingHint: 'سيب التطبيق مفتوح… الشغل بيكمل لوحده.',
    ready: 'خلص. التطبيق جاهز للتثبيت.',
    refused: 'المساعد بيبني تطبيقات وألعاب بس.',
    offline: 'النت فصل. جرّب تاني.',
    icon: 'الأيقونة', look: 'الشكل', screens: 'الشاشات', colours: 'الألوان',
    prevHint: 'اسحب عشان تشوف الشاشات، ودوس على الشاشة عشان تغيّرها.',
    screenAsk: 'شاشة «{s}». تحب تغيّر إيه فيها؟',
    photoIn: 'وصلت الصورة. هحطها في التطبيق.',
    photoIcon: 'خليها أيقونة التطبيق',
    photoIconOn: 'تمام، الصورة بقت أيقونة التطبيق.',
    photoBad: 'مش قادر أقرا الصورة دي. جرّب صورة تانية.',
    fileIn: 'وصل الملف. هستخدم اللي فيه في التطبيق.',
    htmlIn: 'الملف ده تطبيق HTML كامل، فهبنيه زي ما هو من غير ما أكتب واحد جديد. خليني أسألك على الاسم والأيقونة والباكدج بس.',
    adsApp: 'ابعت معرّف تطبيق AdMob (App ID)، شكله ca-app-pub-0000000000000000~0000000000 — هتلاقيه في حساب AdMob.',
    adsBad: 'ده مش معرّف AdMob صحيح. لازم يبقى بالشكل ده: ca-app-pub-…~…',
    adsBanner: 'معرّف إعلان البانر (ad unit)؟ شكله ca-app-pub-…/…',
    adsInter: 'معرّف الإعلان اللي بين الشاشات (interstitial)؟ أو سيبها فاضية.',
    adsUnitBad: 'الشكل مش صح. لازم يبقى بالشكل ده: ca-app-pub-…/…',
    adsSkip: 'سيبها فاضية',
    thisScreen: 'الشاشة دي',
    screenAskThis: 'تحب تغيّر إيه في الشاشة دي؟',
    waitTurn: 'لسه بحضّر التعديل اللي قبله… هعمل ده أول ما يخلص.',
    queued: 'هعمله بعد ما يخلص اللي شغال.',
    adsReady: 'تمام، الإعلانات هتتحط في التطبيق.',
    fileBad: 'النوع ده من الملفات مش بقدر أقراه لسه. جرّب ملف نصي أو صورة.',
    permOther: 'صلاحية تانية',
    permAsk: 'اكتب اسم الصلاحية اللي عايزها (مثال: الإشعارات، الاهتزاز، البلوتوث، جهات الاتصال).',
    permUnknown: 'مش عارف الصلاحية دي. اكتب اسمها بشكل أوضح، أو اكتبها كده: android.permission.X'
  },
  en: {
    hi: 'Welcome! I am the MT APK assistant. What are we making today?',
    newApp: 'A new app', newSite: 'A new website', updateApp: 'Change a project',
    siteName: 'What is the site called? That is the name on the page and in the admin.',
    siteNameBad: 'Type at least two letters.',
    siteStyle: 'Pick the site style. All three are edited later from the admin page.',
    siteStyleBad: 'Pick one of the three below.',
    siteUser: 'Admin username? Latin letters and numbers (3-20) — this is how you log in to the admin.',
    siteUserBad: 'Use Latin letters, numbers, _ or . — 3 to 20 characters.',
    sitePass: 'Admin password? At least 6 characters. Do not forget it, it is your admin account.',
    sitePassBad: 'The password needs at least 6 characters.',
    siteCreating: 'Setting the site up…',
    siteReady: 'The site is ready.',
    siteAdmin: 'Admin page',
    openSite: 'Open the site', openAdmin: 'Admin page', againSite: 'Another site',
    siteFail: 'I could not create the site now. Try again.',
    siteNoLogin: 'Log in to your MT APK account first so I can make a site.',
    idea: 'Tell me the idea: an app or a game, and what it should do.',
    name: 'What is the app called? Type "you pick" if you do not mind.',
    pkgBad: 'Use a name like com.mtapk.myapp — lowercase letters, numbers and dots.',
    pkg: 'Package name? e.g. com.mtapk.myapp — or leave it to me.',
    colour: 'Pick a colour, or leave it to me.',
    perms: 'Which permissions does it need? Tap them, then "Done".',
    permsDone: 'Done',
    splash: 'Should the start screen be animated?',
    size: 'Set the width and height if you want (e.g. 360×640), or leave it to me.',
    ads: 'Do you want ads in it?',
    notifyQ: 'Do you want notifications (Firebase) in it?',
    yes: 'Yes', no: 'No', you: 'You pick',
    build: 'Build it',
    project: 'Which project do we change?',
    change: 'What should change in it?',
    auto: 'Keep automatic updates on?',
    designing: 'One moment… preparing the look.',
    design: 'This is how the app will look. Type any change or tap one below, then press "Build it".',
    designFail: 'I could not prepare the design. Try again.',
    changeAsk: 'What should I change in the look?',
    building: 'Building the app',
    buildingHint: 'Keep the app open… the work carries on by itself.',
    ready: 'Done. The app is ready to install.',
    refused: 'The assistant builds apps and games only.',
    offline: 'No connection. Try again.',
    icon: 'Icon', look: 'Look', screens: 'Screens', colours: 'Colours',
    prevHint: 'Swipe to see the screens, tap a screen to change it.',
    screenAsk: 'Screen "{s}". What should change in it?',
    photoIn: 'Got the photo. I will put it in the app.',
    photoIcon: 'Use it as the app icon',
    photoIconOn: 'Done, the photo is the app icon now.',
    photoBad: 'I could not read that photo. Try another one.',
    fileIn: 'Got the file. I will use what is in it in the app.',
    htmlIn: 'That file is a whole HTML app, so I will build it as it is instead of writing a new one. Let me just ask for the name, the icon and the package.',
    adsApp: 'Send the AdMob App ID, it looks like ca-app-pub-0000000000000000~0000000000 — you will find it in your AdMob account.',
    adsBad: 'That is not a valid AdMob App ID. It has to look like ca-app-pub-…~…',
    adsBanner: 'The banner ad unit id? It looks like ca-app-pub-…/…',
    adsInter: 'The interstitial ad unit id? Or leave it empty.',
    adsUnitBad: 'That shape is wrong. It has to look like ca-app-pub-…/…',
    adsSkip: 'Leave it empty',
    thisScreen: 'this screen',
    screenAskThis: 'What should change in this screen?',
    waitTurn: 'Still working on the change before it… I will do this as soon as it is done.',
    queued: 'I will do that once the one in progress finishes.',
    adsReady: 'Done, the ads go into the app.',
    fileBad: 'I cannot read that kind of file yet. Try a text file or a photo.',
    permOther: 'Another permission',
    permAsk: 'Type the permission you want (for example: notifications, vibrate, bluetooth, contacts).',
    permUnknown: 'I do not know that permission. Say it more plainly, or type it like android.permission.X'
  }
};
var AI_EXPECT = 18000; // characters a finished app usually runs to, for the percentage
var ai = null;
var aiPrevGo = null; // shows another screen of the preview

function aiWord(key) { return (AI_TEXT[lang] && AI_TEXT[lang][key]) || AI_TEXT.ar[key] || key; }
function aiIdeas(kind) {
  var set = (kind === 'changes') ? AI_CHANGES : AI_IDEAS;
  return set[lang] || set.ar;
}
function aiColourLabel(c) { return lang === 'ar' ? c.id : c.en; }
function aiPermLabel(p) { return lang === 'ar' ? p.id : p.en; }

function aiReset() {
  ai = {
    mode: 'build', project: null, perms: ['إنترنت'], colour: '', splash: '', auto: '', ads: '', notify: '', protect: '',
    size: { w: '', h: '' }, name: '', pkg: '', idea: '', answers: {}, busy: false, step: 'hi',
    site: { name: '', style: '', user: '', pass: '', url: '', admin: '' },
    design: '', designHtml: '', designData: null, focusScreen: '', prev: null, frame: null,
    photo: '', photoIcon: false, file: null, ownHtml: '', extraPerms: [], adIds: null, pending: '', pct: 0, mood: 'idle',
    queue: '',
    finish: null, typing: null
  };
}

function aiOpen() {
  aiReset();
  $('ai-chat').textContent = '';
  aiQuota();
  aiSay(aiWord('hi'), [aiWord('newApp'), aiWord('newSite'), aiWord('updateApp')], 'wave');
  navigateTo('screen-ai');
}

/** The website section: four steps and a result, no chat. */
var siteW = { step: 1, style: '', name: '', domain: '', user: '', pass: '', busy: false, url: '', admin: '' };

function openSiteWizard() {
  if (!user) { showToast(t('aiNoLogin')); return; }
  siteW = { step: 1, style: '', name: '', domain: '', user: '', pass: '', busy: false, url: '', admin: '' };
  ['site-name', 'site-domain', 'site-pass'].forEach(function (id) { if ($(id)) $(id).value = ''; });
  all('.site-tpl', function (b) { b.classList.remove('on'); });
  siteErr('');
  paintSiteW();
  navigateTo('screen-site');
}

function siteErr(message) {
  var e = $('site-err');
  if (!e) return;
  e.textContent = message || '';
  e.classList.toggle('hidden', !message);
}

function paintSiteW() {
  for (var i = 1; i <= 5; i++) { var box = $('site-step-' + i); if (box) box.classList.toggle('hidden', i !== siteW.step); }
  var no = $('site-step-no');
  if (no) no.textContent = siteW.step <= 4 ? siteW.step + '/4' : '';
  var next = $('site-next');
  if (next) {
    next.textContent = siteW.step === 4 ? t('siteCreate') : t('siteNext');
    next.classList.toggle('hidden', siteW.step === 5);
    next.disabled = siteW.busy;
  }
}

/** One step forward, checking only that step's field. */
function siteNext() {
  if (siteW.busy) return;
  siteErr('');
  var step = siteW.step;
  if (step === 1) {
    if (!siteW.style) return siteErr(t('sitePickBad'));
    siteW.step = 2;
    paintSiteW();
    if ($('site-name')) $('site-name').focus();
    return;
  }
  if (step === 2) {
    var name = $('site-name').value.trim();
    if (name.length < 2) return siteErr(t('siteNameBad'));
    siteW.name = name.slice(0, 60);
    siteW.step = 3;
    paintSiteW();
    if ($('site-domain')) $('site-domain').focus();
    return;
  }
  if (step === 3) {
    var domain = $('site-domain').value.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(domain)) return siteErr(t('siteDomainBad'));
    siteW.domain = domain;
    siteW.step = 4;
    paintSiteW();
    if ($('site-pass')) $('site-pass').focus();
    return;
  }
  if (step === 4) {
    var pass = $('site-pass').value;
    if (pass.length < 6 || pass.length > 100) return siteErr(t('sitePassBad'));
    siteW.user = 'admin';
    siteW.pass = pass;
    return siteCreateNow();
  }
}

function siteCreateNow() {
  siteW.busy = true;
  paintSiteW();
  var next = $('site-next');
  if (next) next.textContent = t('siteWait');
  api('POST', '/site/create', {
    name: siteW.name, style: siteW.style, domain: siteW.domain, adminUser: siteW.user, adminPass: siteW.pass
  }, function (error, data) {
    siteW.busy = false;
    if (error || !data || !data.url) {
      paintSiteW();
      siteErr(data && data.message ? data.message : t(error === 'login' ? 'siteNoLogin' : 'siteFail'));
      return;
    }
    siteW.url = data.url;
    siteW.admin = data.admin;
    if ($('site-url')) $('site-url').textContent = data.url;
    if ($('site-admin-url')) $('site-admin-url').textContent = data.admin;
    siteW.step = 5;
    paintSiteW();
  });
}

function aiQuota() {
  $('ai-quota').textContent = t('aiLoading');
  api('GET', '/ai/quota', null, function (error, data) {
    if (error) { $('ai-quota').textContent = t(error); return; }
    if (data.admin || data.limit === null) { $('ai-quota').textContent = t('aiAdmin'); return; }
    // a paid plan has two counters that run out apart, so each one is shown on its own
    if (data.split) {
      $('ai-quota').textContent = t('aiQuotaSplit')
        .replace('{buildsLeft}', data.buildsLeft).replace('{buildsLimit}', data.buildsLimit)
        .replace('{updatesLeft}', data.updatesLeft).replace('{updatesLimit}', data.updatesLimit);
      return;
    }
    var left = Math.max(0, data.limit - data.used);
    var when = new Date(data.resets).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB');
    $('ai-quota').textContent = t(data.daily ? 'aiQuotaDay' : 'aiQuota').replace('{left}', left).replace('{limit}', data.limit)
      .replace('{builds}', data.builds).replace('{updates}', data.updates).replace('{date}', when);
  });
}

/** The little robot beside every answer: it talks, laughs, teases, thinks. */
function aiBot(mood) {
  var box = element('div', 'ai-bot ' + (mood || 'idle'));
  box.appendChild(element('span', 'ai-bot-eye l'));
  box.appendChild(element('span', 'ai-bot-eye r'));
  box.appendChild(element('span', 'ai-bot-mouth'));
  return box;
}

function aiScroll() {
  var box = $('ai-chat');
  box.scrollTop = box.scrollHeight;
}

/** An answer from the assistant, typed out, with the choices he can tap. */
function aiSay(text, chips, mood) {
  var row = element('div', 'ai-msg');
  row.appendChild(aiBot(mood || 'talk'));
  var bubble = element('div', 'ai-bubble');
  row.appendChild(bubble);
  $('ai-chat').appendChild(row);
  aiScroll();
  var full = String(text || ''), i = 0;
  bubble.textContent = '';
  // a new answer finishes the one before it instead of cutting it off
  aiFinishTyping();
  (function step() {
    if (i >= full.length) { aiChipsRow(chips || []); aiScroll(); return; }
    i = Math.min(full.length, i + 3);
    bubble.textContent = full.slice(0, i);
    aiScroll();
    var timer = setTimeout(step, 16);
    ai.typing = timer;
    ai.finish = function () {
      clearTimeout(timer);
      bubble.textContent = full;
      aiChipsRow(chips || []);
    };
  })();
}

/** Stops the typing mid-way and shows the whole line. */
function aiFinishTyping() {
  if (ai && ai.finish) { var f = ai.finish; ai.finish = null; f(); }
}

function aiHear(text) {
  var row = element('div', 'ai-msg mine');
  row.appendChild(element('div', 'ai-bubble', String(text)));
  $('ai-chat').appendChild(row);
  aiScroll();
  aiMood(aiReadMood(text));
}

/** What he wrote decides the robot's face. */
function aiReadMood(text) {
  var s = String(text || '');
  if (/هه|😂|😄|😁|ضحك/.test(s)) return 'laugh';
  if (/مش فاهم|ليه|إيه ده|ايه ده|\?/.test(s)) return 'think';
  if (/بسرعة|يلا|لسه|بطيء/.test(s)) return 'tease';
  if (/شكرا|تسلم|جميل|حلو/.test(s)) return 'happy';
  return 'idle';
}

function aiMood(kind) {
  ai.mood = kind;
  all('.ai-bot', function (b) {
    ['idle', 'talk', 'laugh', 'tease', 'think', 'happy', 'wave'].forEach(function (c) { b.classList.remove(c); });
    b.classList.add(kind);
  });
}

/** One chip: tapping it answers for him. */
function aiChip(item) {
  var label = typeof item === 'string' ? item : item.label;
  var run = typeof item === 'string' ? null : item.run;
  var on = item && item.on;
  var chip = element('button', 'ai-chip btn-press' + (on ? ' on' : ''), label);
  chip.type = 'button';
  chip.addEventListener('click', function () {
    if (run) { run(); return; }
    aiSubmit(label);
  });
  return chip;
}

function aiChipsRow(list) {
  var box = $('ai-chips');
  box.textContent = '';
  var all = list.slice();
  // a long list (the permissions) scrolls sideways, and the last two stay in view
  if (all.length > 6) {
    var strip = element('div', 'ai-chips-long');
    box.appendChild(strip);
    all.slice(0, -2).forEach(function (item) { strip.appendChild(aiChip(item)); });
    all.slice(-2).forEach(function (item) { box.appendChild(aiChip(item)); });
  } else {
    all.forEach(function (item) { box.appendChild(aiChip(item)); });
  }
  aiScroll();
}

/** A request that never came back must not lock the chat: after this long the wait is dropped. */
function aiStuck() {
  return !!(ai && ai.busy && ai.startedAt && (Date.now() - ai.startedAt) > 150000);
}

function aiSubmit(text) {
  var said = String(text || '').trim();
  if (!said) return;
  if (aiStuck()) { ai.busy = false; ai.run = null; }
  if (ai && ai.busy && ai.step === 'design' && said !== aiWord('build')) {
    ai.queue = said;
    showToast(aiWord('queued'));
    return;
  }
  aiHear(said);
  var step = ai.step;
  if (ai.photo && said === aiWord('photoIcon')) {
    ai.photoIcon = true;
    showToast(aiWord('photoIconOn'));
    if (step === 'design') aiSay(aiWord('design'), aiIdeas('changes').concat([aiWord('build')]), 'point');
    return;
  }
  if (step === 'hi') {
    if (said === aiWord('updateApp')) { ai.mode = 'update'; ai.step = 'project'; return aiAsk(); }
    if (said === aiWord('newSite')) {
      if (!user) { aiSay(aiWord('siteNoLogin'), [aiWord('newApp')], 'think'); return; }
      ai.mode = 'site'; ai.step = 'siteName'; return aiAsk();
    }
    ai.mode = 'build';
    // typing the idea instead of tapping «تطبيق جديد» still counts
    if (said !== aiWord('newApp')) { ai.idea = said; ai.step = 'name'; return aiAsk(); }
    ai.step = 'idea'; return aiAsk();
  }
  if (step === 'idea') { ai.idea = said; ai.step = 'name'; return aiAsk(); }
  if (step === 'change') { ai.idea = said; ai.step = 'auto'; return aiAsk(); }
  if (step === 'name') {
    ai.name = (said === aiWord('you')) ? '' : said;
    ai.step = 'pkg'; return aiAsk();
  }
  if (step === 'pkg') {
    var pkg = (said === aiWord('you')) ? '' : said.replace(/\s+/g, '');
    if (pkg && !/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(pkg)) {
      aiSay(aiWord('pkgBad'), [aiWord('you')], 'think');
      return;
    }
    ai.pkg = pkg;
    ai.step = 'colour'; return aiAsk();
  }
  if (step === 'colour') {
    var picked = '';
    AI_COLORS.forEach(function (c) { if (said.indexOf(c.id) >= 0 || said.toLowerCase() === String(c.en).toLowerCase()) picked = c.id; });
    ai.colour = (said === aiWord('you')) ? '' : picked;
    ai.step = 'perms'; return aiAsk();
  }
  if (step === 'perms') {
    if (said === aiWord('permsDone')) { ai.step = 'splash'; return aiAsk(); }
    if (said === aiWord('permOther')) { ai.step = 'permAsk'; return aiSay(aiWord('permAsk'), [aiWord('permsDone')], 'point'); }
    var p = null;
    AI_PERMS.forEach(function (x) { if (said.indexOf(x.id) >= 0 || said.toLowerCase() === String(x.en).toLowerCase()) p = x.id; });
    if (p) {
      var i = ai.perms.indexOf(p);
      if (i >= 0) ai.perms.splice(i, 1); else ai.perms.push(p);
      return aiAsk(true);
    }
    ai.step = 'splash'; return aiAsk();
  }
  if (step === 'permAsk') {
    if (said === aiWord('permsDone')) { ai.step = 'perms'; return aiAsk(true); }
    var wanted = aiPermFrom(said);
    if (!wanted.length) return aiSay(aiWord('permUnknown'), [aiWord('permsDone')], 'think');
    wanted.forEach(function (p) { if (ai.extraPerms.indexOf(p) < 0) ai.extraPerms.push(p); });
    var shown = wanted.map(function (p) { return p.replace('android.permission.', ''); }).join(' · ');
    aiSay((lang === 'ar' ? 'ضفت: ' : 'Added: ') + shown, [aiWord('permOther'), aiWord('permsDone')], 'happy');
    return;
  }
  if (step === 'splash') {
    ai.splash = said === aiWord('yes') ? 'yes' : said === aiWord('no') ? 'no' : '';
    ai.step = 'size'; return aiAsk();
  }
  if (step === 'size') {
    var nums = said.match(/\d{2,4}/g) || [];
    ai.size = { w: nums[0] || '', h: nums[1] || '' };
    ai.step = 'ads'; return aiAsk();
  }
  if (step === 'ads') {
    ai.ads = said === aiWord('yes') ? 'yes' : said === aiWord('no') ? 'no' : '';
    if (ai.ads === 'yes' && boot.ads !== false) { ai.step = 'adsApp'; return aiSay(aiWord('adsApp'), [], 'point'); }
    ai.step = 'notify'; return aiAsk();
  }
  if (step === 'notify') {
    ai.notify = said === aiWord('yes') ? 'yes' : said === aiWord('no') ? 'no' : '';
    ai.step = 'protect'; return aiAsk();
  }
  if (step === 'protect') {
    ai.protect = said === aiWord('yes') ? 'yes' : said === aiWord('no') ? 'no' : '';
    return aiAfterAds();
  }
  if (step === 'adsApp') {
    var appId = said.replace(/\s+/g, '');
    if (!/^ca-app-pub-\d{10,20}~\d{5,15}$/.test(appId)) return aiSay(aiWord('adsBad'), [], 'think');
    ai.adIds = { provider: 'admob', appId: appId, banner: '', interstitial: '' };
    ai.step = 'adsBanner';
    return aiSay(aiWord('adsBanner'), [aiWord('adsSkip')], 'point');
  }
  if (step === 'adsBanner') {
    if (said !== aiWord('adsSkip')) {
      var banner = said.replace(/\s+/g, '');
      if (!/^ca-app-pub-\d{10,20}\/\d{5,20}$/.test(banner)) return aiSay(aiWord('adsUnitBad'), [aiWord('adsSkip')], 'think');
      ai.adIds.banner = banner;
    }
    ai.step = 'adsInter';
    return aiSay(aiWord('adsInter'), [aiWord('adsSkip')], 'point');
  }
  if (step === 'adsInter') {
    if (said !== aiWord('adsSkip')) {
      var inter = said.replace(/\s+/g, '');
      if (!/^ca-app-pub-\d{10,20}\/\d{5,20}$/.test(inter)) return aiSay(aiWord('adsUnitBad'), [aiWord('adsSkip')], 'think');
      ai.adIds.interstitial = inter;
    }
    aiSay(aiWord('adsReady'), [], 'happy');
    ai.step = 'notify'; return aiAsk();
  }
  if (step === 'auto') {
    ai.auto = said === aiWord('yes') ? 'yes' : said === aiWord('no') ? 'no' : '';
    ai.step = 'ads'; return aiAsk();
  }
  if (step === 'project') {
    ai.step = 'change'; return aiAsk();
  }
  if (step === 'siteName') {
    if (said.length < 2) return aiSay(aiWord('siteNameBad'), [], 'think');
    ai.site.name = said.slice(0, 60);
    ai.step = 'siteStyle'; return aiAsk();
  }
  if (step === 'siteStyle') {
    var pickedSite = null;
    AI_SITES.forEach(function (st) {
      if (said === aiSiteLabel(st) || said.toLowerCase() === String(st.en).toLowerCase()) pickedSite = st.id;
    });
    if (!pickedSite) return aiSay(aiWord('siteStyleBad'), AI_SITES.map(aiSiteLabel), 'think');
    ai.site.style = pickedSite;
    ai.step = 'siteUser'; return aiAsk();
  }
  if (step === 'siteUser') {
    var siteUser = said.replace(/\s+/g, '');
    if (!/^[a-zA-Z0-9_.]{3,20}$/.test(siteUser)) return aiSay(aiWord('siteUserBad'), [], 'think');
    ai.site.user = siteUser;
    ai.step = 'sitePass'; return aiAsk();
  }
  if (step === 'sitePass') {
    if (said.length < 6 || said.length > 100) return aiSay(aiWord('sitePassBad'), [], 'think');
    ai.site.pass = said;
    return aiSiteCreate();
  }
  if (step === 'design') {
    if (said === aiWord('build')) return aiGo();
    return aiDesign(said); // any other words are a change to the look
  }
}

/** After the ads questions: his own file is previewed as it is, otherwise the look is written. */
function aiAfterAds() {
  if (ai.ownHtml) return aiShowDesign(ai.ownHtml);
  return aiDesign('');
}

/** Asks the question for the current step, with its choices. */
function aiAsk(keepChips) {
  var step = ai.step;
  if (step === 'project') {
    var list = [];
    try { list = JSON.parse(bridge.projects()); } catch (e) { list = []; }
    if (!list.length) { aiSay(t('aiNoProjects'), [aiWord('newApp')]); return; }
    aiSay(aiWord('project'), list.map(function (p) {
      return { label: p.appName || p.packageName, run: function () { ai.project = p; aiHear(p.appName || p.packageName); ai.step = 'change'; aiAsk(); } };
    }));
    return;
  }
  if (step === 'siteName') { aiSay(aiWord('siteName'), []); return; }
  if (step === 'siteStyle') { aiSay(aiWord('siteStyle'), AI_SITES.map(aiSiteLabel)); return; }
  if (step === 'siteUser') { aiSay(aiWord('siteUser'), []); return; }
  if (step === 'sitePass') { aiSay(aiWord('sitePass'), []); return; }
  if (step === 'idea') { aiSay(aiWord('idea'), aiIdeas().concat([aiWord('build')])); return; }
  if (step === 'change') { aiSay(aiWord('change'), [aiWord('build')]); return; }
  if (step === 'name') { aiSay(aiWord('name'), [aiWord('you')]); return; }
  if (step === 'pkg') { aiSay(aiWord('pkg'), [aiWord('you')]); return; }
  if (step === 'colour') {
    aiSay(aiWord('colour'), AI_COLORS.map(aiColourLabel).concat([aiWord('you')]));
    return;
  }
  if (step === 'perms') {
    if (keepChips) {
      aiChipsRow(AI_PERMS.map(function (p) {
        return { label: aiPermLabel(p), on: ai.perms.indexOf(p.id) >= 0, run: function () { aiSubmit(aiPermLabel(p)); } };
      }).concat([
        { label: aiWord('permOther'), run: function () { aiSubmit(aiWord('permOther')); } },
        { label: aiWord('permsDone'), run: function () { aiSubmit(aiWord('permsDone')); } }
      ]));
      return;
    }
    aiSay(aiWord('perms'), AI_PERMS.map(aiPermLabel).concat([aiWord('permOther'), aiWord('permsDone')]));
    return;
  }
  if (step === 'splash') { aiSay(aiWord('splash'), [aiWord('yes'), aiWord('no'), aiWord('you')]); return; }
  if (step === 'size') { aiSay(aiWord('size'), [aiWord('you')]); return; }
  if (step === 'auto') { aiSay(aiWord('auto'), [aiWord('yes'), aiWord('no'), aiWord('you')]); return; }
  if (step === 'ads') { aiSay(aiWord('ads'), [aiWord('yes'), aiWord('no'), aiWord('you')]); return; }
  if (step === 'notify') { aiSay(aiWord('notifyQ'), [aiWord('yes'), aiWord('no'), aiWord('you')]); return; }
  if (step === 'protect') { aiSay(aiWord('protectQ'), [aiWord('yes'), aiWord('no'), aiWord('you')]); return; }
}

/** Builds the website on the server and hands back its link and its admin page. */
function aiSiteCreate() {
  aiSay(aiWord('siteCreating'), [], 'think');
  ai.busy = true;
  api('POST', '/site/create', {
    name: ai.site.name, style: ai.site.style, adminUser: ai.site.user, adminPass: ai.site.pass
  }, function (error, data) {
    ai.busy = false;
    if (error || !data || !data.url) {
      var why = data && data.message ? data.message : (error === 'login' ? aiWord('siteNoLogin') : aiWord('siteFail'));
      aiSay(why, [aiWord('newSite')], 'think');
      return;
    }
    ai.site.url = data.url;
    ai.site.admin = data.admin;
    ai.mood = 'happy';
    // the buttons stay under the last line too, so the link can be opened without copying it
    var acts = [
      { label: aiWord('openSite'), run: function () { if (bridge.openUrl) bridge.openUrl(data.url); } },
      { label: aiWord('openAdmin'), run: function () { if (bridge.openUrl) bridge.openUrl(data.admin); } },
      { label: aiWord('againSite'), run: function () { ai.step = 'siteName'; aiAsk(); } }
    ];
    aiSay(aiWord('siteReady') + ' ' + data.url, acts, 'happy');
    aiSay(aiWord('siteAdmin') + ': ' + data.admin + ' — ' + ai.site.user, acts, 'point');
  });
}

/** The answers, as the server and the design brief want them. */
function aiAnswers() {
  var out = {};
  var you = aiWord('you');
  out['اللغة'] = lang === 'ar' ? 'عربي' : 'English';
  if (ai.mode === 'update') {
    out['تحديثات تلقائية'] = ai.auto === 'yes' ? 'نعم' : ai.auto === 'no' ? 'لا' : you;
    out['إعلانات'] = ai.ads === 'yes' ? 'نعم' : ai.ads === 'no' ? 'لا' : you;
    out['إشعارات'] = ai.notify === 'yes' ? 'نعم' : ai.notify === 'no' ? 'لا' : you;
    out['حماية الملف'] = ai.protect === 'yes' ? 'نعم' : ai.protect === 'no' ? 'لا' : you;
  } else {
    out['اسم التطبيق'] = ai.name || you;
    out['اسم الباكدج'] = ai.pkg || you;
    out['اللون'] = ai.colour || you;
    var perms = ai.perms.slice();
    ai.extraPerms.forEach(function (p) { perms.push(p.replace('android.permission.', '')); });
    out['الصلاحيات'] = perms.join('، ') || you;
    out['إشعارات'] = ai.notify === 'yes' ? 'نعم' : ai.notify === 'no' ? 'لا' : you;
    out['حماية الملف'] = ai.protect === 'yes' ? 'نعم' : ai.protect === 'no' ? 'لا' : you;
    out['شاشة البداية متحركة'] = ai.splash === 'yes' ? 'نعم' : ai.splash === 'no' ? 'لا' : you;
    if (ai.size.w || ai.size.h) out['المقاس'] = (ai.size.w || '؟') + '×' + (ai.size.h || '؟');
  }
  return out;
}

/** Asks the server for the look, so he can see it and change it before anything is built. */
function aiDesign(note) {
  if (ai.busy) { if (note) ai.queue = note; return; }
  var asked = note ? ((ai.focusScreen ? ('في الشاشة «' + ai.focusScreen + '»: ') : '') + note) : '';
  ai.askedIndex = -1;
  var idea = ai.idea + (asked ? ('\nتعديل مطلوب: ' + asked) : '');
  ai.answers = aiAnswers();
  ai.busy = true;
  ai.startedAt = Date.now();
  ai.pending = 'design';
  ai.step = 'design';
  var row = aiSay(aiWord('designing'), [], 'think');
  ai.run = aiProgressRow();
  bridge.ai(JSON.stringify({ idea: idea, mode: 'design', answers: ai.answers, design: ai.designHtml, file: ai.file }));
}

/** A line that fills up while the answer streams in. */
function aiProgressRow() {
  var row = element('div', 'ai-msg');
  row.appendChild(aiBot('talk'));
  var bubble = element('div', 'ai-bubble ai-run-bubble');
  bubble.appendChild(element('p', 'ai-run-text', ''));
  var bar = element('div', 'ai-bar');
  var fill = element('div', 'ai-bar-fill');
  bar.appendChild(fill);
  bubble.appendChild(bar);
  bubble.appendChild(element('p', 'ai-run-pct', '0%'));
  row.appendChild(bubble);
  $('ai-chat').appendChild(row);
  aiScroll();
  return { bubble: bubble, fill: fill, pct: bubble.querySelector('.ai-run-pct'), text: bubble.querySelector('.ai-run-text') };
}

function aiSetPct(pct) {
  if (!ai.run) return;
  var p = Math.max(0, Math.min(100, Math.round(pct)));
  ai.pct = p;
  ai.run.fill.style.width = p + '%';
  ai.run.pct.textContent = p + '%';
}

/** Called from Android while the answer streams in. */
function onAiProgress(chars) {
  if (!ai || !ai.busy) return;
  if (ai.run) ai.run.text.textContent = aiWord(ai.pending === 'design' ? 'designing' : 'building') + ' · ' + Math.round(chars / 1024) + 'KB';
  aiSetPct(ai.pending === 'design' ? Math.min(95, chars * 4) : Math.min(95, chars * 100 / AI_EXPECT));
}

/** Called from Android when the assistant is done (or refused). */
function onAiDone(status, text) {
  if (!ai) return;
  var was = ai.pending;
  ai.busy = false;
  ai.pending = '';
  if (ai.run) { ai.run.bubble.parentNode.parentNode.removeChild(ai.run.bubble.parentNode); ai.run = null; }
  if (status === 0) { showToast(t('offline')); aiSay(aiWord('offline'), [], 'think'); return; }
  if (status !== 200) {
    var data = {};
    try { data = JSON.parse(text); } catch (e) { /* not json */ }
    showToast(data.message || t('aiFailed'));
    if (data.error === 'ai_quota') aiQuota();
    if (was === 'design') aiSay(data.message || aiWord('designFail'), [aiWord('build')], 'think');
    return;
  }
  if (was === 'design') {
    try { aiShowDesign(text); } catch (err) { aiSay(aiWord('designFail'), [aiWord('build')], 'think'); }
    aiNextQueued();
    return;
  }
  var html = aiClean(text);
  if (!html) { aiSay(aiWord('refused'), [], 'tease'); return; }
  aiSay(aiWord('ready'), [], 'happy');
  aiBuildApp(html);
}

/** The design round writes the whole app: it goes into a phone frame, one screen at a time. */
function aiShowDesign(text) {
  var html = aiClean(text);
  if (!html) { aiSay(aiWord('refused'), [], 'tease'); return; }
  ai.designHtml = html;
  ai.design = '';
  ai.focusScreen = '';
  ai.step = 'design';
  aiSay(aiWord('design'), aiIdeas('changes').concat([aiWord('build')]), 'point');
  aiPreview(html);
}

/** The app page, with the pager added: it shows one screen and answers the frame's messages. */
function aiPreviewDoc(html, index) {
  var start = Math.max(0, index || 0);
  var script = '<scr' + 'ipt>(function(){' +
    'var list=[].slice.call(document.querySelectorAll(".screen,[data-title]"));' +
    'if(!list.length)list=[document.body];' +
    'var names=list.map(function(s){return s.getAttribute("data-title")||"";});' +
    'function show(i){list.forEach(function(s,j){s.style.display=(j===i)?"":"none";});}' +
    'show(' + start + ');' +

    'try{parent.postMessage({mtTitles:names},"*");}catch(err){}' +
    '})();</scr' + 'ipt>';
  var out = String(html);
  var at = out.toLowerCase().lastIndexOf('</body>');
  out = at < 0 ? out + script : out.slice(0, at) + script + out.slice(at);
  var style = '<style>html,body{margin:0;padding:0;overflow:hidden;height:100%}' +
    '*{pointer-events:none!important;-webkit-user-select:none;user-select:none}' +
    '.screen{box-sizing:border-box}</style>';
  var head = out.toLowerCase().indexOf('<head>');
  if (head >= 0) out = out.slice(0, head + 6) + style + out.slice(head + 6);
  else out = style + out;
  return aiWithPhoto(out);
}

/** The screens the app declares, read from the code, so the preview never depends on the frame. */
function aiScreenTitles(html) {
  var out = [], m, re = /data-title\s*=\s*"([^"]{1,40})"/g;
  while ((m = re.exec(html))) out.push(m[1]);
  if (out.length) return out;
  var n = (String(html).match(/class\s*=\s*"[^"]*\bscreen\b[^"]*"/g) || []).length;
  for (var i = 0; i < Math.max(1, n); i++) out.push('');
  return out;
}

/** The app in a phone frame: swipe through the screens, tap one to change it. */
function aiPreview(html) {
  if (ai.prev && ai.prev.parentNode) ai.prev.parentNode.removeChild(ai.prev);
  var wrap = element('div', 'ai-prev');
  var head = element('div', 'ai-prev-head');
  head.appendChild(element('span', 'ai-prev-name', (ai.name || '').trim() || t('aiDefaultName')));
  var count = element('span', 'ai-prev-count', '');
  head.appendChild(count);
  wrap.appendChild(head);

  var phone = element('div', 'ai-prev-phone');
  var inner = element('div', 'ai-prev-inner');
  var frame = document.createElement('iframe');
  frame.className = 'ai-prev-frame';
  frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals');
  frame.setAttribute('scrolling', 'no');
  frame.setAttribute('title', 'preview');
  aiLoad(frame, html);
  inner.appendChild(frame);
  phone.appendChild(inner);
  var touch = element('div', 'ai-prev-touch');
  phone.appendChild(touch);
  wrap.appendChild(phone);

  var dots = element('div', 'ai-prev-dots');
  wrap.appendChild(dots);
  wrap.appendChild(element('p', 'ai-prev-hint', aiWord('prevHint')));
  $('ai-chat').appendChild(wrap);
  ai.prev = wrap;
  ai.frame = frame;
  ai.prevIndex = 0;
  ai.askedIndex = -1;
  ai.titles = aiScreenTitles(html);
  aiScroll();
  aiPrevDots();

  var go = function (i) {
    var n = Math.max(1, ai.titles.length || 1);
    var next = ((i % n) + n) % n;
    if (next === ai.prevIndex && ai.doc) return;
    ai.prevIndex = next;
    aiPrevDots();
    aiLoad(frame, ai.designHtml, next);
  };
  aiPrevGo = go;

  var startX = 0, startY = 0, down = false;
  var begin = function (x, y) { startX = x; startY = y; down = true; };
  var end = function (x, y) {
    if (!down) return;
    down = false;
    var dx = x - startX, dy = y - startY;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) { go(ai.prevIndex + (dx < 0 ? 1 : -1)); return; }
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) aiPrevTap();
  };
  touch.addEventListener('touchstart', function (e) { var t = e.touches[0]; begin(t.clientX, t.clientY); }, { passive: true });
  touch.addEventListener('touchend', function (e) { var t = e.changedTouches[0]; end(t.clientX, t.clientY); }, { passive: true });
  touch.addEventListener('mousedown', function (e) { begin(e.clientX, e.clientY); });
  touch.addEventListener('mouseup', function (e) { end(e.clientX, e.clientY); });
}

/** The frame says how many screens it found and what they are called. */
/** The app goes into the frame in its address, so it is on screen the moment the frame opens. */
function aiLoad(frame, html, index) {
  ai.doc = aiPreviewDoc(html, index);
  frame.src = 'preview.html?' + (++previewRuns) + '#doc=' + encodeURIComponent(ai.doc);
}

window.addEventListener('message', function (e) {
  if (!ai || !ai.frame) return;
  var d = e.data || {};
  if (!d.mtTitles) return;
  var said = d.mtTitles.filter(function (x) { return x; });
  if (!said.length) return; // the code already gave us the screens
  ai.titles = said;
  aiPrevDots();
});

function aiPrevDots() {
  if (!ai || !ai.prev) return;
  var dots = ai.prev.querySelector('.ai-prev-dots');
  var count = ai.prev.querySelector('.ai-prev-count');
  if (!dots) return;
  dots.textContent = '';
  var total = Math.max(1, (ai.titles || []).length);
  for (var i = 0; i < total; i++) {
    (function (i) {
      var d = element('button', 'ai-prev-dot' + (i === ai.prevIndex ? ' on' : ''));
      d.type = 'button';
      d.setAttribute('aria-label', (ai.titles && ai.titles[i]) || String(i + 1));
      d.addEventListener('click', function () { if (aiPrevGo) aiPrevGo(i); });
      dots.appendChild(d);
    })(i);
  }
  if (count) count.textContent = (ai.prevIndex + 1) + '/' + total;
}

/** Tapping the screen asks what to change in that one, once, and never while a change runs. */
function aiPrevTap() {
  if (!ai) return;
  if (aiStuck()) { ai.busy = false; ai.run = null; }
  if (ai.busy) { showToast(aiWord('waitTurn')); return; }
  var title = (ai.titles && ai.prevIndex < ai.titles.length) ? ai.titles[ai.prevIndex] : '';
  var chips = aiIdeas('changes').concat([aiWord('build')]);
  if (ai.prevIndex === ai.askedIndex) { aiChipsRow(chips); return; } // already asked for this one
  ai.askedIndex = ai.prevIndex;
  ai.focusScreen = title;
  var ask = title ? aiWord('screenAsk').replace('{s}', title) : aiWord('screenAskThis');
  aiSay(ask, chips, 'point');
}

/** The photo he attached goes into the app wherever the marker is; without one, its own icon does. */
function aiWithPhoto(html) {
  var out = String(html || '');
  if (out.indexOf('__PHOTO__') < 0) return out;
  var fill = (ai && ai.photo) ? ai.photo : aiIcon(aiAppColour(), ((ai && ai.name) || '').charAt(0) || '؟', 256);
  return out.split('__PHOTO__').join(fill);
}

/** The colour he picked, or the app's own brand red. */
function aiAppColour() {
  var colour = '#E11D48';
  if (ai) AI_COLORS.forEach(function (c) { if (c.id === ai.colour) colour = c.css; });
  return colour;
}

/** Puts the AdMob ids he sent in the chat into the build form. */
function aiAdIds() {
  if (!ai || !ai.adIds) return false;
  if (boot.ads === false) { showToast(t('err_ads_missing')); return false; }
  var p = 'html';
  var box = $(p + '-ads');
  if (box) box.checked = true;
  var set = function (id, v) { var e = $(id); if (e) e.value = v || ''; };
  set(p + '-ads-app', ai.adIds.appId);
  set(p + '-ads-banner', ai.adIds.banner);
  set(p + '-ads-inter', ai.adIds.interstitial);
  var every = $(p + '-ads-every');
  if (every) every.value = '3';
  adsUi[p] = { provider: 'admob', top: adsUi[p] ? adsUi[p].top : false };
  return true;
}

/** Runs the change he sent while another one was still being written. */
function aiNextQueued() {
  if (!ai || !ai.queue) return;
  var next = ai.queue;
  ai.queue = '';
  aiDesign(next);
}

/** Starts the build: the design he approved goes with the idea. */
function aiGo() {
  if (!ai || ai.busy) return;
  if (!ai.idea) { ai.step = 'idea'; return aiAsk(); }
  if (ai.mode === 'update' && !ai.project) { ai.step = 'project'; return aiAsk(); }
  ai.answers = aiAnswers();
  var payload = { idea: ai.idea, mode: ai.mode, answers: ai.answers, design: ai.design, file: ai.file };
  if (ai.mode === 'update') {
    var code = '';
    try { code = unb64(bridge.projectHtml(ai.project.id)); } catch (e) { code = ''; }
    if (!code) { showToast(t('aiFailed')); return; }
    payload.code = code;
  }
  ai.busy = true;
  ai.startedAt = Date.now();
  ai.pending = 'build';
  ai.run = aiProgressRow();
  ai.run.text.textContent = aiWord('building');
  // The app he swiped through is the app he gets: it goes to the build as it is, and the plan is
  // charged for it the same way.
  if (ai.designHtml) {
    payload.html = ai.designHtml;
    if (ai.ownHtml) payload.own = true; // nothing was written for it, so it costs him nothing
    aiSetPct(30);
  } else {
    aiSetPct(0);
  }
  bridge.ai(JSON.stringify(payload));
}

function unb64(text) {
  var bin = atob(text), bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (window.TextDecoder) return new TextDecoder().decode(bytes);
  return decodeURIComponent(escape(bin));
}

/** Puts every permission he chose in the build form, so the APK manifest carries all of them. */
function aiEnsurePerms() {
  if (!ai) return;
  var screen = $('screen-html');
  if (!screen) return;
  var want = [];
  ai.perms.forEach(function (id) {
    AI_PERMS.forEach(function (p) { if (p.id === id) want = want.concat(p.list); });
  });
  want = want.concat(ai.extraPerms || []);
  want.forEach(function (perm) {
    var box = null;
    all('#screen-html input[data-perm]', function (b) {
      if (b.dataset.perm.split(',').indexOf(perm) >= 0) box = b;
    });
    if (!box) {
      box = document.createElement('input');
      box.type = 'checkbox';
      box.className = 'sr-only';
      box.setAttribute('data-perm', perm);
      screen.appendChild(box);
    }
    box.checked = true;
  });
}

/** The answer may come wrapped in ```html fences or with a word before it. */
function aiClean(text) {
  var out = String(text || '').trim();
  if (out.indexOf('رفض') === 0) return null;
  out = out.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
  var start = out.search(/<!DOCTYPE html/i);
  if (start < 0) start = out.search(/<html/i);
  var end = out.toLowerCase().lastIndexOf('</html>');
  if (start < 0 || end < start) return null;
  return out.slice(start, end + 7);
}

/** What the app actually uses decides which permissions the build needs. */
function aiNeededPerms(html) {
  var need = [];
  var s = String(html || '');
  if (/getUserMedia|mediaDevices/.test(s)) need.push('كاميرا', 'ميكروفون');
  if (/geolocation/i.test(s)) need.push('الموقع');
  if (/localStorage|indexedDB|sessionStorage/.test(s)) need.push('تخزين');
  need.forEach(function (id) {
    if (ai.perms.indexOf(id) < 0) {
      ai.perms.push(id);
      var spec = null;
      AI_PERMS.forEach(function (x) { if (x.id === id) spec = x; });
      showToast((lang === 'ar' ? 'ضفت صلاحية ' : 'Added the permission ') + (spec ? aiPermLabel(spec) : id));
    }
  });
  return need;
}

/** A square icon in the chosen colour with the app's first letter. */
function aiIcon(colour, letter, side) {
  var size = side || 512, c = document.createElement('canvas');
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
  html = aiWithPhoto(html);
  aiNeededPerms(html);
  var update = ai.mode === 'update' && ai.project;
  var name = (ai.name || '').trim() || t('aiDefaultName');
  var pkg = (ai.pkg || '').trim() || ('com.mtapk.ai.' + Date.now().toString(16).slice(-6));
  openForm('html', update ? ai.project : null);
  if (!update) {
    $('html-name').value = name;
    $('html-pkg').value = pkg;
  }
  htmlFile = { name: 'index.html', base64: b64(html) };
  all('#screen-html input[data-perm]', function (b) {
    var first = b.dataset.perm.split(',')[0];
    // the internet stays on whatever he picked: the app needs it to update and to show ads
    b.checked = b.disabled || /android\.permission\.INTERNET$/.test(b.dataset.perm) || ai.perms.some(function (id) {
      var spec = null;
      AI_PERMS.forEach(function (p) { if (p.id === id) spec = p; });
      return spec && spec.list.indexOf(first) >= 0;
    });
  });
  aiEnsurePerms();
  htmlLabels();
  $('html-protect').checked = ai.protect === 'yes';
  var wantsNotify = ai.notify === 'yes' || (ai.notify !== 'no'
    && (ai.perms.indexOf('الإشعارات') >= 0 || ai.perms.indexOf('android.permission.POST_NOTIFICATIONS') >= 0));
  if (wantsNotify && boot.notify !== false) {
    $('html-notify').checked = true; // the panel is on the form: he uploads the file and presses Build
    renderNotify('html');
    showToast(t('aiNotify'));
    return;
  }
  if (update) {
    $('html-auto').checked = ai.auto !== 'no' && isPaid();
  }
  if (ai.ads === 'yes' && !aiAdIds()) { showToast(t('aiAds')); return; } // his own ad ids are typed in the form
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
  img.src = (ai.photoIcon && ai.photo) ? ai.photo : aiIcon(colour, name.charAt(0));
}

function aiBuildNow() {
  var spec = collect('html');
  openDialog(t('building'), '', false);
  bridge.build(JSON.stringify(spec));
}

/** The ع / e switch: the assistant speaks the app's language, not the phone's. */
function aiLang() {
  lang = (lang === 'ar') ? 'en' : 'ar';
  applySettings();
  $('ai-lang').textContent = (lang === 'ar') ? 'ع' : 'e';
  aiQuota();
  aiSay(aiWord(ai.step === 'idea' ? 'idea' : ai.step === 'design' ? 'design' : 'hi'),
    ai.step === 'design' ? aiIdeas('changes').concat([aiWord('build')]) : [aiWord('newApp'), aiWord('updateApp')]);
}

/** A photo from the phone: it goes into the app at the __PHOTO__ marker, or becomes its icon. */
function aiPhotoBubble(src) {
  var row = element('div', 'ai-msg mine');
  var bubble = element('div', 'ai-bubble ai-shot');
  var img = document.createElement('img');
  img.src = src;
  img.alt = '';
  bubble.appendChild(img);
  row.appendChild(bubble);
  $('ai-chat').appendChild(row);
  aiScroll();
}

function aiPhotoTake(dataUrl) {
  var img = new Image();
  img.onload = function () {
    var max = 640;
    var k = Math.min(1, max / Math.max(img.width, img.height));
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k));
    c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    ai.photo = c.toDataURL('image/jpeg', 0.85);
    aiPhotoBubble(ai.photo);
    if (ai.frame && ai.designHtml) aiLoad(ai.frame, ai.designHtml, ai.prevIndex); // the photo shows up at once
    aiSay(aiWord('photoIn'), [aiWord('photoIcon')], 'happy');
  };
  img.onerror = function () { showToast(aiWord('photoBad')); };
  img.src = dataUrl;
}

$('ai-photo').addEventListener('click', function () { $('ai-photo-file').click(); });
$('ai-photo-file').addEventListener('change', function () {
  var file = this.files && this.files[0];
  this.value = '';
  if (!file) return;
  if (/^image\//.test(String(file.type || ''))) {
    var image = new FileReader();
    image.onload = function () { aiPhotoTake(String(image.result)); };
    image.onerror = function () { showToast(aiWord('photoBad')); };
    image.readAsDataURL(file);
    return;
  }
  if (!aiIsText(file)) { showToast(aiWord('fileBad')); return; }
  var text = new FileReader();
  if (aiIsHtml(file)) {
    text.onload = function () { aiOwnHtml(file.name, String(text.result)); };
    text.onerror = function () { showToast(aiWord('fileBad')); };
    text.readAsText(file);
    return;
  }
  text.onload = function () { aiFileTake(file.name, String(text.result)); };
  text.onerror = function () { showToast(aiWord('fileBad')); };
  text.readAsText(file);
});

function aiIsHtml(file) {
  var name = String(file.name || '').toLowerCase();
  return /\.(html|htm)$/.test(name) || String(file.type || '').toLowerCase() === 'text/html';
}

/** A finished HTML file is the app: it goes to the identity questions and then straight to build. */
function aiOwnHtml(name, text) {
  var html = aiClean(text);
  if (!html) { showToast(aiWord('fileBad')); return; }
  ai.ownHtml = html;
  ai.designHtml = '';
  ai.mode = 'build';
  ai.idea = ai.idea || (lang === 'ar' ? 'تطبيق من ملف HTML' : 'An app from an HTML file');
  aiFileBubble(String(name || 'app.html'), html.length, false);
  aiSay(aiWord('htmlIn'), [], 'happy');
  ai.step = 'name';
  aiAsk();
}

/** Text and data files can be read and handed to the build; anything else says so. */
function aiIsText(file) {
  var name = String(file.name || '').toLowerCase();
  var type = String(file.type || '').toLowerCase();
  if (/^text\//.test(type) || /json|xml|csv|javascript|yaml/.test(type)) return true;
  return /\.(txt|csv|tsv|json|md|html|htm|xml|js|css|log|ini|yml|yaml)$/.test(name);
}

var AI_FILE_MAX = 40000; // characters of a file the app can carry

function aiFileTake(name, text) {
  var body = String(text || '');
  var cut = body.length > AI_FILE_MAX;
  if (cut) body = body.slice(0, AI_FILE_MAX);
  ai.file = { name: String(name || 'file'), text: body, cut: cut };
  aiFileBubble(ai.file.name, body.length, cut);
  aiSay(aiWord('fileIn'), [], 'happy');
}

function aiFileBubble(name, size, cut) {
  var row = element('div', 'ai-msg mine');
  var bubble = element('div', 'ai-bubble ai-file');
  bubble.appendChild(element('span', 'ai-file-icon', '📄'));
  var box = element('div', 'min-w-0');
  box.appendChild(element('p', 'ai-file-name', name));
  box.appendChild(element('p', 'ai-file-size', (size / 1024).toFixed(1) + ' KB' + (cut ? ' · ' + (lang === 'ar' ? 'أول جزء منه' : 'first part') : '')));
  bubble.appendChild(box);
  row.appendChild(bubble);
  $('ai-chat').appendChild(row);
  aiScroll();
}

/* A newer release: the app asks, and he decides. Nothing installs on its own. */
var updateShown = '';

function onUpdate(json) {
  var info = null;
  try { info = JSON.parse(String(json || '')); } catch (e) { info = null; }
  if (!info || !info.url) return;
  if (updateShown === String(info.version)) return; // asked once for this version
  updateShown = String(info.version);
  var box = $('update');
  if (!box) return;
  box.classList.remove('hidden');
  box.classList.add('flex');
}

function updateClose() {
  var box = $('update');
  if (!box) return;
  box.classList.add('hidden');
  box.classList.remove('flex');
}

if ($('update-direct')) {
  $('update-direct').addEventListener('click', function () {
    updateClose();
    if (bridge && bridge.installUpdate) bridge.installUpdate();
  });
  $('update-site').addEventListener('click', function () {
    updateClose();
    if (bridge && bridge.openUrl) bridge.openUrl('https://mtapk.pages.dev');
  });
  $('update-later').addEventListener('click', updateClose);
}

// the check may have finished before this page was ready: ask once it is
if (bridge && bridge.updateInfo) {
  try { var knownUpdate = bridge.updateInfo(); if (knownUpdate) onUpdate(knownUpdate); } catch (e) { /* no update */ }
  // the check may still be in the air while this page loads: keep asking for a few seconds
  [3000, 6000, 10000, 15000, 20000].forEach(function (ms) {
    setTimeout(function () {
      try { var late = bridge.updateInfo(); if (late) onUpdate(late); } catch (e) { /* no update */ }
    }, ms);
  });
}

$('ai-fab').addEventListener('click', aiOpen);
if ($('home-new-site')) $('home-new-site').addEventListener('click', openSiteWizard);
if ($('projects-new-site')) $('projects-new-site').addEventListener('click', openSiteWizard);
all('.site-tpl', function (b) {
  b.addEventListener('click', function () {
    siteW.style = b.getAttribute('data-tpl');
    all('.site-tpl', function (x) { x.classList.remove('on'); });
    b.classList.add('on');
    siteErr('');
  });
});
if ($('site-next')) $('site-next').addEventListener('click', siteNext);
if ($('site-open')) $('site-open').addEventListener('click', function () { if (bridge && siteW.url) bridge.openUrl(siteW.url); });
if ($('site-open-admin')) $('site-open-admin').addEventListener('click', function () { if (bridge && siteW.admin) bridge.openUrl(siteW.admin); });
if ($('site-again')) $('site-again').addEventListener('click', openSiteWizard);
$('ai-lang').addEventListener('click', aiLang);
$('ai-send').addEventListener('click', function () {
  var box = $('ai-idea');
  var text = box.value.trim();
  if (!text) return;
  box.value = '';
  aiSubmit(text);
});
$('ai-idea').addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('ai-send').click(); }
});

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
