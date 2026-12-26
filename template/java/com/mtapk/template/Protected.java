package com.mtapk.template;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * The page of an app built with «حماية الملف»: assets/site/app.bin is opened in memory only, so
 * unpacking the APK does not hand over index.html. The key is the app's own signing certificate,
 * which the APK does not contain either.
 */
final class Protected {
    private static final String FILE = "site/app.bin";
    private static final String SALT = "mtapk-file-1";
    private static String cached;

    static boolean has(Context context) {
        try {
            context.getAssets().open(FILE).close();
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    /** The page, or null when it cannot be opened. */
    static String html(Context context) {
        if (cached != null) return cached;
        try {
            byte[] sealed = read(context.getAssets().open(FILE));
            if (sealed.length < 13) throw new IOException("short file");
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key(context), "AES"), new GCMParameterSpec(128, sealed, 0, 12));
            byte[] plain = cipher.doFinal(sealed, 12, sealed.length - 12);
            cached = new String(plain, StandardCharsets.UTF_8);
            Log.i("MTAPK-PROTECT", "ok " + cached.length());
            return cached;
        } catch (Exception e) {
            Log.e("MTAPK-PROTECT", "cannot read the protected file", e);
            return null;
        }
    }

    private static byte[] key(Context context) throws Exception {
        PackageManager manager = context.getPackageManager();
        PackageInfo info = manager.getPackageInfo(context.getPackageName(), PackageManager.GET_SIGNATURES);
        Signature[] signatures = info.signatures;
        if (signatures == null || signatures.length == 0) throw new IllegalStateException("no signature");
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        digest.update(signatures[0].toByteArray());
        digest.update(SALT.getBytes(StandardCharsets.UTF_8));
        return digest.digest();
    }

    private static byte[] read(InputStream in) throws IOException {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return out.toByteArray();
        } finally {
            in.close();
        }
    }
}
