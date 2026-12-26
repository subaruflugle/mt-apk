package com.mtapk.template;

import android.app.Activity;
import android.webkit.WebView;
import android.widget.LinearLayout;

import org.json.JSONObject;

/** The plain template has no ads. The ads template (template-ads/) replaces this class with a real one. */
final class Ads {
    static void init(Activity activity, LinearLayout root, WebView web, JSONObject config, boolean htmlApp) {
    }

    static void onResume() {
    }

    static void onPause() {
    }

    static void onDestroy() {
    }
}
