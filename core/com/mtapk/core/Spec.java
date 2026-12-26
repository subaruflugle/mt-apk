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
    /** "auto", "portrait" or "landscape". */
    public String orientation = "auto";
    /** Ads to put in the app; null for none (needs the ads template). */
    public Ads ads;
    /** The user's own Firebase project; null for an app without notifications (needs a notify template). */
    public Notify notify;
    /** True when the HTML is stored encrypted, so the APK holds no readable page («حماية الملف»). */
    public boolean protect;
    /** The key for that, derived from the app's signing certificate by the builder; null when protect is off. */
    public byte[] protectKey;
    /** SHA-256 of that certificate, as hex: the template refuses to run when its own differs. */
    public String signatureHash;

    /** Ad network settings: AdMob or Start.io. Every unit id is optional, empty means that kind is off. */
    public static class Ads {
        public static final String TEST_ADMOB_APP = "ca-app-pub-3940256099942544~3347511713";
        /** "admob" or "startio". */
        public String provider = "admob";
        public String appId = "";
        public String banner = "", interstitial = "", rewarded = "";
        public boolean bannerTop;
        /** Minutes between interstitials (0: only when the app opens). */
        public int interval = 3;

        private static boolean id(String s) { return s.matches("[A-Za-z0-9~/_.:-]{0,100}"); }

        boolean valid() {
            if (!"admob".equals(provider) && !"startio".equals(provider)) return false;
            if (!id(appId) || !id(banner) || !id(interstitial) || !id(rewarded)) return false;
            if (appId.isEmpty() || (banner + interstitial + rewarded).isEmpty()) return false;
            if ("admob".equals(provider) && !appId.matches("ca-app-pub-\\d{10,20}~\\d{5,15}")) return false;
            if ("startio".equals(provider) && !appId.matches("\\d{4,20}")) return false;
            return interval >= 0 && interval <= 120;
        }

        public String admobApp() { return "admob".equals(provider) ? appId : TEST_ADMOB_APP; }
        public String startioApp() { return "startio".equals(provider) ? appId : "0"; }

        /** The "ads" object of assets/config.json. Values are checked by valid(), so no escaping is needed. */
        public String toJson(boolean allowRewarded) {
            return "{\"provider\":\"" + provider + "\",\"appId\":\"" + appId + "\",\"banner\":\"" + banner
                    + "\",\"bannerTop\":" + bannerTop + ",\"interstitial\":\"" + interstitial
                    + "\",\"interval\":" + interval + ",\"rewarded\":\"" + (allowRewarded ? rewarded : "") + "\"}";
        }
    }

    /**
     * The values of the user's google-services.json that this app needs. They are written into
     * assets/firebase.json, which the template's Notify class turns into the Firebase app.
     */
    public static class Notify {
        public String appId = "", apiKey = "", projectId = "", senderId = "", storageBucket = "";

        /** Null when every value has the shape Firebase itself accepts, otherwise the error key. */
        public String error() {
            if (!appId.matches("1:\\d{6,20}:(android|web):[0-9a-fA-F]{4,64}")) return "err_notify_appid";
            if (!apiKey.matches("AIza[0-9A-Za-z_\\-]{30,50}")) return "err_notify_key";
            if (!projectId.matches("[a-z0-9][a-z0-9-]{2,40}")) return "err_notify_project";
            if (!senderId.matches("\\d{6,20}")) return "err_notify_sender";
            if (!storageBucket.isEmpty() && !storageBucket.matches("[A-Za-z0-9._-]{3,120}")) return "err_notify";
            return null;
        }

        /** The "firebase" object of assets/firebase.json; every value is checked by error(). */
        public String toJson() {
            return "{\"appId\":\"" + appId + "\",\"apiKey\":\"" + apiKey + "\",\"projectId\":\"" + projectId
                    + "\",\"senderId\":\"" + senderId + "\",\"storageBucket\":\"" + storageBucket + "\"}";
        }
    }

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
        if (ads != null && !ads.valid()) return "err_ads";
        if (notify != null) {
            String error = notify.error();
            if (error != null) return error;
        }
        return null;
    }
}
