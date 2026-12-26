package com.mtapk.builder;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;

import com.mtapk.core.FileCipher;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * The templates MT APK builds apps from. They are carried encrypted (assets/template*.apk.bin) and
 * opened only when a build needs one, with a key from MT APK's own signing certificate, so unpacking
 * the APK does not hand them over. build.sh writes them with the same key.
 */
final class Templates {
    private static final String SALT = "mtapk-assets-1";

    static boolean has(Context context, String name) {
        try {
            context.getAssets().open(name + ".bin").close();
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    static byte[] read(Context context, String name) throws Exception {
        byte[] sealed = readAll(context.getAssets().open(name + ".bin"));
        if (sealed.length < 13) throw new IOException("short template");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key(context), "AES"), new GCMParameterSpec(128, sealed, 0, 12));
        return cipher.doFinal(sealed, 12, sealed.length - 12);
    }

    private static byte[] key(Context context) throws Exception {
        PackageManager manager = context.getPackageManager();
        PackageInfo info = manager.getPackageInfo(context.getPackageName(), PackageManager.GET_SIGNATURES);
        Signature[] signatures = info.signatures;
        if (signatures == null || signatures.length == 0) throw new IllegalStateException("no signature");
        return FileCipher.key(signatures[0].toByteArray(), SALT);
    }

    private static byte[] readAll(InputStream in) throws IOException {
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
