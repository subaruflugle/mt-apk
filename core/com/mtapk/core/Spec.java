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
    /** Where the generated app looks for newer versions; null to never update. */
    public String updateUrl;

    /** Returns null when valid, otherwise an error key (translated by the interface). */
    public String validate() {
        if (appName == null || appName.trim().isEmpty()) return "err_name";
        if (packageName == null || packageName.length() > 150
                || !packageName.matches("[a-zA-Z][a-zA-Z0-9_]*(\\.[a-zA-Z][a-zA-Z0-9_]*)+"))
            return "err_package";
        if (versionName == null || versionName.trim().isEmpty()) return "err_version";
        if (versionCode < 1) return "err_code";
        if (html == null && (url == null || !url.matches("(?i)https?://[^\\s/]+\\S*"))) return "err_url";
        if (html != null && html.length == 0) return "err_html";
        if (iconPng == null) return "err_icon";
        return null;
    }
}
