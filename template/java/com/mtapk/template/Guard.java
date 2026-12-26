package com.mtapk.template;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.util.Log;

import org.json.JSONObject;

import java.security.MessageDigest;
import java.util.Locale;

/**
 * The gate of an app built with «حماية الملف»: it has to carry the certificate it was signed with,
 * and its page has to open with that certificate. A copy that was re-signed or edited stops here,
 * before anything is shown. It is a cheap gate: someone who takes the code apart can remove it.
 */
final class Guard {
    static boolean ok(Context context, JSONObject config) {
        String expected = config == null ? "" : config.optString("sig");
        if (expected.isEmpty()) return true; // an app built without the protection: nothing to guard
        if (!expected.equalsIgnoreCase(hash(context))) {
            Log.e("MTAPK-PROTECT", "signature changed");
            return false;
        }
        if (config.optBoolean("protect") && Protected.html(context) == null) {
            Log.e("MTAPK-PROTECT", "the page does not open");
            return false;
        }
        return true;
    }

    /** SHA-256 of the certificate this copy is signed with, as hex. */
    static String hash(Context context) {
        try {
            PackageManager manager = context.getPackageManager();
            PackageInfo info = manager.getPackageInfo(context.getPackageName(), PackageManager.GET_SIGNATURES);
            Signature[] signatures = info.signatures;
            if (signatures == null || signatures.length == 0) return "";
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(signatures[0].toByteArray());
            StringBuilder hex = new StringBuilder();
            for (byte b : digest) hex.append(String.format(Locale.ROOT, "%02X", b));
            return hex.toString();
        } catch (Exception e) {
            return "";
        }
    }
}
