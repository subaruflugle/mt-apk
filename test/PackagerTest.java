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

        for (String bad : Arrays.asList("abc", "com..x", "1a.b", "com.x-y")) {
            web.packageName = bad;
            if (web.validate() == null) throw new AssertionError("accepted " + bad);
        }
    }
}
