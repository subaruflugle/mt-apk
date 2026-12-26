# MT APK

تطبيق أندرويد يصنع تطبيقات على الموبايل نفسه، بدون سيرفر.

- **موقع ← تطبيق**: الاسم، الصلاحيات، الرابط، Package name، الإصدار، الصورة.
- **HTML ← تطبيق**: الاسم، Package name، الإصدار، ملف HTML، الصلاحيات، الصورة.
- الصورة مربعة أو دائرية، مع التحريك والتكبير.
- **تسجيل الدخول**: اسم مستخدم وكلمة مرور. الأدمن يضيف ويوقف ويحذف المستخدمين ويغلق التسجيل. (`server/accounts.js` + D1)
- **الحفظ السحابي**: المشاريع ومفتاح التوقيع محفوظين مع الحساب (`server/index.js`)، وترجع بعد تسجيل الدخول على أي جهاز.
- **المشاريع**: تطبيقات HTML تُحفظ، وتحدّثها بملف جديد وصلاحيات وإصدار جديد.
- **التحديث التلقائي**: التطبيق المصنوع يسأل السيرفر (`server/worker.js` على Cloudflare) عند فتحه، وينزّل الأحدث ويطلب تثبيته.
- التطبيق الناتج يمكن تثبيته مباشرة أو حفظه كملف APK (أندرويد 7 فأحدث).

## التنزيل
آخر إصدار: https://github.com/subaruflugle/mt-apk/releases/latest

## التحديث التلقائي
كل رفع على `main` ينشر إصداراً جديداً، والتطبيق عند فتحه ينزّله ويطلب تثبيته.

## إعداد النشر (مرة واحدة)
من Settings ← Secrets and variables ← Actions أضف: `KEYSTORE_BASE64` و `KEYSTORE_PASSWORD`.
احتفظ بنسخة منهما: ضياعهما يعني أن المستخدمين لن يستطيعوا التحديث.

## ملاحظات
- اسم التطبيق يتغير من `app.properties`.
- الواجهة في `app/assets/ui` (عربي/إنجليزي، ثيم أبيض/أسود)، وطريقة إعادة بناء CSS في `ui-src/tailwind.config.js`.
- الخطوط: Tajawal و JetBrains Mono (رخصة OFL).
- ملف HTML واحد فقط (ضع CSS و JavaScript داخله).
- مفتاح توقيع التطبيقات المصنوعة محفوظ داخل MT APK: لو حذفته فلن تستطيع تحديث تطبيقاتك القديمة.

## Protecting the file

- **حماية الملف** (HTML apps only, off by default): the page is stored in the APK encrypted (AES-256-GCM,
  `assets/site/app.bin`), and the app decrypts it into memory when it opens. Unpacking the APK no longer
  gives you a readable `index.html`.
- The key is not in the APK: it is derived from the certificate the app is signed with (SHA-256 of the
  certificate plus a constant), and the template derives the same key from its own signature at runtime
  (`template/java/com/mtapk/template/Protected.java`).
- This stops someone who opens the APK and looks. It does not stop someone who takes the code apart.

## Notifications (Firebase)

- **الإشعارات**: في نموذج البناء، شغّل «إشعارات (فايربيز)» وارفع `google-services.json` من مشروع فايربيز بتاعك (أو الصق القيم: App ID، مفتاح API، Project ID، Sender ID). الملف لازم يكون فيه الباكدج اللي بتكتبه في النموذج، وإلا التطبيق يرفض ويقول السبب.
- التطبيق الناتج فيه Firebase Messaging وخدمة بتعرض الإشعار، وصلاحية `POST_NOTIFICATIONS` مع طلبها وقت الفتح على أندرويد 13+.
- في كود صفحتك: `MTNotify.getToken()` ترجّع توكن الجهاز، و`window.onMTToken(token)` بتتنادى لما يوصل أو يتغيّر — ابعت التوكن للسيرفر بتاعك وهو اللي يبعت الرسايل.
- التطبيقات اللي من غير ملف فايربيز بتتبني زي ما هي بالظبط، من غير أي زيادة.
- القوالب: `notify/` و`notify-ads/` (زي `ads/`) بتتبني في CI وتتحط جوه التطبيق كـ`template-notify.apk` و`template-notify-ads.apk`.

## Subscriptions, HTML editor, orientation, ads

- **Plans** (weekly / monthly / yearly) are activated by the admin from Settings → Users after the user pays by WhatsApp. Free: 5 apps, no updates, no ads.
- **HTML editor**: write code, preview it, then press *Build* to open the HTML-to-app form with the code already loaded.
- **Orientation** (portrait / landscape / auto) for both website and HTML apps.
- **Ads** (subscribers only): AdMob or Start.io, banner (top/bottom), interstitial (every N minutes) and, for HTML apps, rewarded ads
  (`MTAds.showRewarded()` then `window.onMTReward`). The SDKs live in a second template built by Gradle in CI
  (`ads/`, output `ads-out/template-ads.apk`, embedded in the builder); `build.sh` skips it when the file is missing.
