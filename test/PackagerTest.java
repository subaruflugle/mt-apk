import com.mtapk.core.*;
import java.nio.file.*;
import java.security.*;
import java.util.Arrays;

/** Generates two sample apps with the real engine; test.sh then inspects them with Android's tools. */
public class PackagerTest {
    public static void main(String[] args) throws Exception {
        byte[] template = Files.readAllBytes(Paths.get(args[0]));
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(2048);
        KeyPair pair = g.generateKeyPair();

        Spec web = new Spec();
        web.appName = "موقعي \"التجريبي\"";
        web.packageName = "com.example.websample";
        web.versionName = "2.5";
        web.versionCode = 7;
        web.orientation = "landscape";
        web.url = "https://example.com/?a=1&b=2";
        web.permissions.add("android.permission.CAMERA");
        web.iconPng = Files.readAllBytes(Paths.get(args[1]));

        Spec html = new Spec();
        html.appName = "HTML Sample";
        html.packageName = "a.b";
        html.versionName = "1.0";
        html.html = "<h1>مرحبا MT APK</h1>".getBytes("UTF-8");
        html.iconPng = web.iconPng;

        Files.write(Paths.get(args[2], "web.apk"), ApkSignerV2.sign(ApkPackager.build(template, web), pair.getPrivate(), SelfSigned.create(pair)));
        Files.write(Paths.get(args[2], "html.apk"), ApkSignerV2.sign(ApkPackager.build(template, html), pair.getPrivate(), SelfSigned.create(pair)));

        if (args.length > 3) { // a template like the ads one: extra permissions, provider and ids
            byte[] adsTemplate = Files.readAllBytes(Paths.get(args[3]));
            Spec ads = new Spec();
            ads.appName = "Ads Sample";
            ads.packageName = "com.example.adsample";
            ads.versionName = "1.0";
            ads.html = html.html;
            ads.iconPng = web.iconPng;
            ads.ads = new Spec.Ads();
            ads.ads.provider = "admob";
            ads.ads.appId = "ca-app-pub-3940256099942544~3347511713";
            ads.ads.banner = "ca-app-pub-3940256099942544/6300978111";
            ads.ads.interstitial = "ca-app-pub-3940256099942544/1033173712";
            ads.ads.rewarded = "ca-app-pub-3940256099942544/5224354917";
            Files.write(Paths.get(args[2], "ads.apk"), ApkSignerV2.sign(ApkPackager.build(adsTemplate, ads), pair.getPrivate(), SelfSigned.create(pair)));
            ads.ads.provider = "startio";
            ads.ads.appId = "203456789";
            ads.ads.banner = "1";
            ads.ads.rewarded = "";
            ads.packageName = "com.example.startio";
            Files.write(Paths.get(args[2], "startio.apk"), ApkSignerV2.sign(ApkPackager.build(adsTemplate, ads), pair.getPrivate(), SelfSigned.create(pair)));
            ads.ads.appId = "bad id";
            if (ads.validate() == null) throw new AssertionError("accepted a bad ads id");
            ads.ads.appId = "203456789";
            ads.ads.banner = ads.ads.interstitial = "";
            if (ads.validate() == null) throw new AssertionError("accepted ads without any unit");
        }
        if (args.length > 4) { // the notifications template: the Firebase values become assets/firebase.json
            byte[] notifyTemplate = Files.readAllBytes(Paths.get(args[4]));
            Spec push = new Spec();
            push.appName = "Notify Sample";
            push.packageName = "com.example.notifysample";
            push.versionName = "1.0";
            push.html = html.html;
            push.iconPng = web.iconPng;
            push.notify = new Spec.Notify();
            push.notify.appId = "1:123456789012:android:abc123def456";
            push.notify.apiKey = "AIzaSyD1234567890abcdefghijklmnopqrst";
            push.notify.projectId = "mt-sample";
            push.notify.senderId = "123456789012";
            Files.write(Paths.get(args[2], "notify.apk"), ApkSignerV2.sign(ApkPackager.build(notifyTemplate, push), pair.getPrivate(), SelfSigned.create(pair)));
            push.notify.appId = "not-an-app-id";
            if (push.validate() == null) throw new AssertionError("accepted a bad firebase app id");
            push.notify.appId = "1:123456789012:android:abc123def456";
            push.notify.senderId = "";
            if (push.validate() == null) throw new AssertionError("accepted firebase without a sender");
            push.notify.senderId = "123456789012";
            push.notify.apiKey = "not-a-key";
            if (push.validate() == null) throw new AssertionError("accepted a bad firebase api key");
        }
        // «حماية الملف»: the page is not readable in the APK, and what is stored opens with the app's own key
        Spec locked = new Spec();
        locked.appName = "Locked Sample";
        locked.packageName = "com.example.locked";
        locked.versionName = "1.0";
        locked.html = html.html;
        locked.iconPng = web.iconPng;
        locked.protect = true;
        locked.protectKey = FileCipher.key(SelfSigned.create(pair).getEncoded());
        locked.signatureHash = FileCipher.fingerprint(SelfSigned.create(pair).getEncoded());
        byte[] lockedApk = ApkSignerV2.sign(ApkPackager.build(template, locked), pair.getPrivate(), SelfSigned.create(pair));
        Files.write(Paths.get(args[2], "locked.apk"), lockedApk);
        byte[] sealed = null;
        boolean readable = false;
        java.util.zip.ZipInputStream zin = new java.util.zip.ZipInputStream(new java.io.ByteArrayInputStream(lockedApk));
        for (java.util.zip.ZipEntry e; (e = zin.getNextEntry()) != null; ) {
            if (e.getName().equals("assets/site/app.bin")) sealed = ApkPackager.readAll(zin);
            if (e.getName().equals("assets/site/index.html")) readable = true;
        }
        zin.close();
        if (sealed == null) throw new AssertionError("no encrypted page");
        if (readable) throw new AssertionError("the page is still readable in the APK");
        javax.crypto.Cipher cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(javax.crypto.Cipher.DECRYPT_MODE, new javax.crypto.spec.SecretKeySpec(locked.protectKey, "AES"),
                new javax.crypto.spec.GCMParameterSpec(128, sealed, 0, 12));
        String back = new String(cipher.doFinal(sealed, 12, sealed.length - 12), "UTF-8");
        if (!back.equals(new String(html.html, "UTF-8"))) throw new AssertionError("the stored page does not open");
        String config = "";
        java.util.zip.ZipInputStream again = new java.util.zip.ZipInputStream(new java.io.ByteArrayInputStream(lockedApk));
        for (java.util.zip.ZipEntry e; (e = again.getNextEntry()) != null; ) {
            if (e.getName().equals("assets/config.json")) config = new String(ApkPackager.readAll(again), "UTF-8");
        }
        again.close();
        if (!config.contains("\"protect\":true")) throw new AssertionError("no protection flag: " + config);
        if (!config.contains("\"sig\":\"" + locked.signatureHash + "\"")) throw new AssertionError("no certificate hash: " + config);

        // a website app: there is no file to encrypt, but the copy must still refuse to run when re-signed
        Spec webLocked = new Spec();
        webLocked.appName = "Locked Site";
        webLocked.packageName = "com.example.lockedsite";
        webLocked.versionName = "1.0";
        webLocked.url = "https://example.com";
        webLocked.iconPng = web.iconPng;
        webLocked.protect = true;
        webLocked.protectKey = locked.protectKey;
        webLocked.signatureHash = locked.signatureHash;
        byte[] webLockedApk = ApkSignerV2.sign(ApkPackager.build(template, webLocked), pair.getPrivate(), SelfSigned.create(pair));
        Files.write(Paths.get(args[2], "locked-site.apk"), webLockedApk);
        String webConfig = "";
        java.util.zip.ZipInputStream third = new java.util.zip.ZipInputStream(new java.io.ByteArrayInputStream(webLockedApk));
        for (java.util.zip.ZipEntry e; (e = third.getNextEntry()) != null; ) {
            if (e.getName().equals("assets/config.json")) webConfig = new String(ApkPackager.readAll(third), "UTF-8");
        }
        third.close();
        if (!webConfig.contains("\"sig\":")) throw new AssertionError("the website app has no gate: " + webConfig);
        if (webConfig.contains("\"protect\":true")) throw new AssertionError("the website app claims an encrypted page: " + webConfig);
        for (String bad : Arrays.asList("abc", "com..x", "1a.b", "com.x-y")) {
            web.packageName = bad;
            if (web.validate() == null) throw new AssertionError("accepted " + bad);
        }
    }
}
