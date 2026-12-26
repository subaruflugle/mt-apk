package com.mtapk.builder;

import android.content.Context;
import android.webkit.WebResourceResponse;

import com.mtapk.core.FileCipher;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * The interface itself. It is carried encrypted (assets/ui.zip.bin) and opened into memory when the
 * page is first asked for, so unpacking MT APK does not hand over index.html, app.js or the fonts.
 * The WebView loads it from https://ui.mtapk.local/ and every request is answered from here.
 */
final class Ui {
    static final String HOST = "ui.mtapk.local";
    private static Map<String, byte[]> files;

    static synchronized void open(Context context) throws Exception {
        if (files != null) return;
        byte[] zip = unzipAll(decrypt(context));
        files = zip;
    }

    /** The answer for one request, or null when the interface cannot be opened at all. */
    static WebResourceResponse response(Context context, String path) {
        try {
            open(context);
        } catch (Exception e) {
            return null;
        }
        String name = path == null ? "" : path.replaceFirst("^/", "");
        if (name.isEmpty()) name = "index.html";
        byte[] data = files.get(name);
        if (data == null) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null,
                    new ByteArrayInputStream(new byte[0]));
        }
        String mime = mime(name);
        return new WebResourceResponse(mime, mime.startsWith("text/") || mime.contains("javascript") ? "UTF-8" : null,
                new ByteArrayInputStream(data));
    }

    private static String mime(String name) {
        if (name.endsWith(".html")) return "text/html";
        if (name.endsWith(".js")) return "application/javascript";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".woff2")) return "font/woff2";
        if (name.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    private static byte[] decrypt(Context context) throws Exception {
        byte[] sealed = readAll(context.getAssets().open("ui.zip.bin"));
        if (sealed.length < 13) throw new IOException("short interface");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key(context), "AES"), new GCMParameterSpec(128, sealed, 0, 12));
        return cipher.doFinal(sealed, 12, sealed.length - 12);
    }

    private static byte[] key(Context context) throws Exception {
        android.content.pm.PackageManager manager = context.getPackageManager();
        android.content.pm.PackageInfo info = manager.getPackageInfo(context.getPackageName(),
                android.content.pm.PackageManager.GET_SIGNATURES);
        android.content.pm.Signature[] signatures = info.signatures;
        if (signatures == null || signatures.length == 0) throw new IllegalStateException("no signature");
        return FileCipher.key(signatures[0].toByteArray(), "mtapk-assets-1");
    }

    private static Map<String, byte[]> unzipAll(byte[] zip) throws IOException {
        Map<String, byte[]> out = new HashMap<String, byte[]>();
        ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(zip));
        try {
            for (ZipEntry e; (e = in.getNextEntry()) != null; ) {
                String name = e.getName();
                if (!name.startsWith("ui/") || e.isDirectory()) continue;
                out.put(name.substring(3), readAll(in));
            }
        } finally {
            in.close();
        }
        return out;
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[65536];
        for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        return out.toByteArray();
    }
}
