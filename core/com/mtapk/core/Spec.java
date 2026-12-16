package com.mtapk.core;

import java.util.ArrayList;
import java.util.List;

/** Everything the user chose for the app being generated. */
public class Spec {
    public String appName;
    public String packageName;
    public String versionName;
    public int versionCode = 1;
    public List<String> permissions = new ArrayList<String>();
    /** Set for website apps; null for HTML apps. */
    public String url;
    /** Set for HTML apps; null for website apps. */
    public byte[] html;
    public byte[] iconPng;

    /** Returns null when valid, otherwise an Arabic message. */
    public String validate() {
        if (appName == null || appName.trim().isEmpty()) return "اكتب اسم التطبيق";
        if (packageName == null || packageName.length() > 150
                || !packageName.matches("[a-zA-Z][a-zA-Z0-9_]*(\\.[a-zA-Z][a-zA-Z0-9_]*)+"))
            return "اسم الحزمة غير صحيح، مثال: com.example.app";
        if (versionName == null || versionName.trim().isEmpty()) return "اكتب رقم الإصدار";
        if (versionCode < 1) return "كود الإصدار لازم يكون 1 أو أكثر";
        if (html == null && (url == null || !url.matches("(?i)https?://[^\\s/]+\\S*"))) return "اكتب رابط موقع صحيح";
        if (html != null && html.length == 0) return "ملف HTML فارغ";
        if (iconPng == null) return "اختر صورة التطبيق";
        return null;
    }
}
