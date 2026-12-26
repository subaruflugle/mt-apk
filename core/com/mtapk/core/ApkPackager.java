package com.mtapk.core;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/** Turns the template APK plus a Spec into an unsigned, aligned APK. */
public final class ApkPackager {
    private static final String ICON = "res/drawable-nodpi-v4/app_icon.png";

    public static byte[] build(byte[] template, Spec spec) throws IOException {
        String error = spec.validate();
        if (error != null) throw new IllegalArgumentException(error);
        Set<String> permissions = new HashSet<String>(spec.permissions);
        if (spec.html == null) permissions.add("android.permission.INTERNET");
        permissions.remove("android.permission.REQUEST_INSTALL_PACKAGES");
        permissions.remove("android.permission.UPDATE_PACKAGES_WITHOUT_USER_ACTION");
        if (spec.updateUrl != null) {
            permissions.add("android.permission.INTERNET");
            permissions.add("android.permission.REQUEST_INSTALL_PACKAGES");
            permissions.add("android.permission.UPDATE_PACKAGES_WITHOUT_USER_ACTION");
        }

        if (spec.ads != null) {
            permissions.add("android.permission.INTERNET");
            permissions.add("android.permission.ACCESS_NETWORK_STATE");
        }

        if (spec.notify != null) permissions.add("android.permission.INTERNET"); // Firebase needs it

        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ZipOutputStream zip = new ZipOutputStream(bytes);
        ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(template));
        boolean iconReplaced = false;
        for (ZipEntry e; (e = in.getNextEntry()) != null; ) {
            String name = e.getName();
            if (name.startsWith("META-INF/")) continue;
            byte[] data = readAll(in);
            if (name.equals("AndroidManifest.xml")) data = ManifestEditor.edit(data, spec, permissions);
            if (name.equals(ICON)) { data = spec.iconPng; iconReplaced = true; }
            put(zip, bytes, name, data, name.equals("resources.arsc") || name.endsWith(".png"));
        }
        if (!iconReplaced) throw new IOException("template icon not found");
        String config = "{\"url\":" + (spec.html == null ? quote(spec.url) : "null")
                + (spec.updateUrl == null ? "" : ",\"update\":" + quote(spec.updateUrl))
                + (spec.ads == null ? "" : ",\"ads\":" + spec.ads.toJson(spec.html != null))
                // «حماية الملف»: the certificate this app is signed with, and whether the page is encrypted
                + (spec.protect ? ",\"sig\":" + quote(spec.signatureHash == null ? "" : spec.signatureHash) : "")
                + (spec.protect && spec.html != null ? ",\"protect\":true" : "")
                + "}";
        put(zip, bytes, "assets/config.json", config.getBytes(StandardCharsets.UTF_8), false);
        if (spec.notify != null) {
            put(zip, bytes, "assets/firebase.json", spec.notify.toJson().getBytes(StandardCharsets.UTF_8), false);
        }
        if (spec.html != null) {
            if (spec.protect) {
                if (spec.protectKey == null) throw new IllegalArgumentException("err_protect");
                // a page that sits beside the html (images, files) would not be there: it is one file
                byte[] locked;
                try {
                    locked = FileCipher.encrypt(spec.html, spec.protectKey);
                } catch (Exception e) {
                    throw new IOException(e.toString());
                }
                put(zip, bytes, "assets/site/app.bin", locked, false);
            } else {
                put(zip, bytes, "assets/site/index.html", spec.html, false);
            }
        }
        zip.close();
        return bytes.toByteArray();
    }

    /** Stored entries must start on a 4 byte boundary (required for resources.arsc). */
    private static void put(ZipOutputStream zip, ByteArrayOutputStream out, String name, byte[] data, boolean store)
            throws IOException {
        ZipEntry e = new ZipEntry(name);
        e.setTime(1700000000000L);
        if (store) {
            CRC32 crc = new CRC32();
            crc.update(data);
            e.setMethod(ZipEntry.STORED);
            e.setSize(data.length);
            e.setCompressedSize(data.length);
            e.setCrc(crc.getValue());
            zip.flush();
            // local header is 30 bytes + name + extra; setTime() adds no extra field for this date
            int dataStart = out.size() + 30 + name.getBytes(StandardCharsets.UTF_8).length;
            int pad = (4 - dataStart % 4) % 4;
            if (pad != 0) e.setExtra(new byte[pad + 4]); // at least a 4 byte extra record header
        }
        zip.putNextEntry(e);
        zip.write(data);
        zip.closeEntry();
    }

    private static String quote(String s) {
        return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }

    public static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[65536];
        for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        return out.toByteArray();
    }
}
