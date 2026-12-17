package com.mtapk.builder;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import com.mtapk.core.ApkPackager;
import com.mtapk.core.ApkSignerV2;
import com.mtapk.core.Spec;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;

/** Hosts the interface in assets/ui and does the native work it asks for. */
public class MainActivity extends Activity {
    private static final int PICK_FILE = 1, SAVE_APK = 2;

    WebView web;
    volatile byte[] apk;
    private volatile String apkName;
    private boolean building;
    /** "", "published" or "pub_fail": what happened on the update server for the last build. */
    private volatile String note = "";
    private ValueCallback<Uri[]> fileCallback;
    private FrameLayout root;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setFitsSystemWindows(true);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        root.addView(web);
        setContentView(root);
        applyTheme(prefs().getString("theme", "dark"));

        web.getSettings().setJavaScriptEnabled(true);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return true; // the bridge must only ever be visible to our own page
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                String[] accept = params.getAcceptTypes();
                boolean image = accept.length > 0 && accept[0].startsWith("image/");
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(image ? "image/*" : "*/*");
                try {
                    startActivityForResult(i, PICK_FILE);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        web.loadUrl("file:///android_asset/ui/index.html");
        Updater.check(this);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("goBack()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) finish();
            }
        });
    }

    private SharedPreferences prefs() {
        return getSharedPreferences("settings", MODE_PRIVATE);
    }

    /** Toast text in the language chosen in the settings screen. */
    static String text(android.content.Context context, String arabic, String english) {
        String lang = context.getSharedPreferences("settings", MODE_PRIVATE).getString("lang", defaultLanguage());
        return "en".equals(lang) ? english : arabic;
    }

    private static String defaultLanguage() {
        return "ar".equals(Locale.getDefault().getLanguage()) ? "ar" : "en";
    }

    private void applyTheme(String theme) {
        boolean light = "light".equals(theme);
        int color = light ? 0xfff4f6fb : 0xff000000;
        root.setBackgroundColor(color);
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(light && Build.VERSION.SDK_INT < 26 ? 0xff000000 : color);
        // LIGHT_STATUS_BAR and LIGHT_NAVIGATION_BAR: dark icons on the white theme
        getWindow().getDecorView().setSystemUiVisibility(light ? 0x2000 | 0x10 : 0);
    }

    private Object user() throws org.json.JSONException {
        if (Account.token(this).isEmpty()) return JSONObject.NULL;
        return new JSONObject().put("name", Account.username(this)).put("admin", Account.admin(this));
    }

    private class Bridge {
        @JavascriptInterface
        public String info() throws Exception {
            return new JSONObject()
                    .put("lang", prefs().getString("lang", defaultLanguage()))
                    .put("theme", prefs().getString("theme", "dark"))
                    .put("version", getPackageManager().getPackageInfo(getPackageName(), 0).versionName)
                    .put("user", user())
                    .toString();
        }

        @JavascriptInterface
        public void saveSettings(final String lang, final String theme) {
            prefs().edit().putString("lang", lang).putString("theme", theme).apply();
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    applyTheme(theme);
                }
            });
        }

        @JavascriptInterface
        public void build(final String json) {
            synchronized (this) {
                if (building) return;
                building = true;
            }
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String error = null;
                    note = "";
                    try {
                        error = generate(new JSONObject(json));
                    } catch (Exception e) {
                        error = String.valueOf(e.getMessage());
                    } catch (OutOfMemoryError e) {
                        error = "out of memory";
                    }
                    building = false;
                    final String script = "onBuilt(" + (error == null ? "null" : JSONObject.quote(error)) + ","
                            + JSONObject.quote(String.valueOf(apkName)) + "," + JSONObject.quote(note) + ")";
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (!isFinishing() && !isDestroyed()) web.evaluateJavascript(script, null);
                        }
                    });
                }
            }).start();
        }

        /** Account calls: the answer arrives in onApi(id, status, body). */
        @JavascriptInterface
        public void api(final int id, final String method, final String path, final String body) {
            if (!path.startsWith("/auth/") && !path.startsWith("/admin/")) return;
            new Thread(new Runnable() {
                @Override
                public void run() {
                    int status = 0;
                    String answer = "{}";
                    try {
                        byte[] bytes = "POST".equals(method) ? body.getBytes("UTF-8") : null;
                        Server.Response r = Server.send(method, Server.BASE + path, Account.token(MainActivity.this),
                                bytes, "content-type", "application/json");
                        status = r.status;
                        JSONObject o = new JSONObject(r.body);
                        if (o.has("token")) {
                            Account.save(MainActivity.this, o.getString("token"), o.getString("username"),
                                    o.getBoolean("admin"));
                            o.remove("token");
                        }
                        answer = o.toString();
                    } catch (Exception e) {
                        // offline, or not JSON: status tells the page
                    }
                    final String script = "onApi(" + id + "," + status + "," + JSONObject.quote(answer) + ")";
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (!isFinishing() && !isDestroyed()) web.evaluateJavascript(script, null);
                        }
                    });
                }
            }).start();
        }

        /** Forget the session on this device. */
        @JavascriptInterface
        public void signOut() {
            Account.clear(MainActivity.this);
            apk = null;
        }

        /** Brings the account's signing key and projects to this device; answers with onSynced(ok). */
        @JavascriptInterface
        public void sync() {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    boolean ok = true;
                    try {
                        Keys.load(MainActivity.this);
                        Projects.sync(MainActivity.this);
                    } catch (Exception e) {
                        ok = false;
                    }
                    final String script = "onSynced(" + ok + ")";
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (!isFinishing() && !isDestroyed()) web.evaluateJavascript(script, null);
                        }
                    });
                }
            }).start();
        }

        @JavascriptInterface
        public String projects() throws Exception {
            return Projects.list(MainActivity.this).toString();
        }

        @JavascriptInterface
        public void deleteProject(final String id) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    boolean done = true;
                    try {
                        Projects.delete(MainActivity.this, id);
                    } catch (Exception e) {
                        done = false;
                    }
                    final String script = "onDeleted(" + done + ")";
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (!isFinishing() && !isDestroyed()) web.evaluateJavascript(script, null);
                        }
                    });
                }
            }).start();
        }

        @JavascriptInterface
        public void install() {
            try {
                if (apk != null) Installer.install(MainActivity.this, apk);
            } catch (Exception e) {
                toast(text(MainActivity.this, "فشل التثبيت: ", "Install failed: ") + e.getMessage());
            }
        }

        @JavascriptInterface
        public void save() {
            Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/vnd.android.package-archive")
                    .putExtra(Intent.EXTRA_TITLE, apkName);
            try {
                startActivityForResult(i, SAVE_APK);
            } catch (Exception e) {
                toast(String.valueOf(e.getMessage()));
            }
        }
    }

    /** Returns null on success, otherwise an error key known to the interface. */
    private String generate(JSONObject o) throws Exception {
        if (Account.token(this).isEmpty()) return "err_login";
        Spec spec = new Spec();
        spec.appName = o.getString("appName");
        spec.packageName = o.getString("packageName");
        spec.versionName = o.getString("versionName");
        spec.versionCode = o.getInt("versionCode");
        JSONArray permissions = o.getJSONArray("permissions");
        for (int i = 0; i < permissions.length(); i++) spec.permissions.add(permissions.getString(i));
        boolean isHtml = !o.has("url");
        JSONObject project = null;
        String id = o.optString("projectId");
        if (!id.isEmpty()) {
            project = Projects.load(this, id);
            if (project == null || !project.optString("owner").equals(Account.username(this))) return "err_missing";
        }
        if (!isHtml) spec.url = o.getString("url");
        else if (!o.isNull("html")) spec.html = Base64.decode(o.getString("html"), Base64.DEFAULT);
        else if (project != null) spec.html = Projects.html(this, id);
        else return "err_html";
        if (!o.isNull("icon")) spec.iconPng = Base64.decode(o.getString("icon"), Base64.DEFAULT);
        String error = spec.validate();
        if (error != null) return error;
        if (spec.packageName.equals(getPackageName())) return "err_self";

        int published = 0;
        boolean autoUpdate = o.optBoolean("autoUpdate");
        if (project == null) {
            if (Projects.packageUsed(this, spec.packageName)) return "err_exists";
            id = Projects.random(16);
            project = new JSONObject().put("owner", Account.username(this)).put("id", id).put("key", Projects.random(32));
        } else {
            spec.packageName = project.getString("packageName"); // an update must keep it
            published = project.optInt("published");
            if (spec.versionCode < project.getInt("versionCode") || spec.versionCode <= published) return "err_newer";
        }
        if (autoUpdate) spec.updateUrl = Server.BASE + "/p/" + id;

        InputStream in = getAssets().open("template.apk");
        byte[] template = ApkPackager.readAll(in);
        in.close();
        Keys keys;
        try {
            keys = Keys.load(this);
        } catch (java.io.IOException e) {
            return "offline";
        }
        apk = ApkSignerV2.sign(ApkPackager.build(template, spec), keys.key, keys.cert);
        apkName = spec.appName.trim().replaceAll("[\\\\/:*?\"<>|]", "_") + "-" + spec.versionName.trim() + ".apk";

        project.put("type", isHtml ? "html" : "url").put("url", isHtml ? "" : spec.url)
                .put("appName", spec.appName.trim()).put("packageName", spec.packageName)
                .put("versionName", spec.versionName.trim()).put("versionCode", spec.versionCode)
                .put("permissions", o.getJSONArray("permissions")).put("autoUpdate", autoUpdate)
                .put("circle", o.optBoolean("circle"))
                .put("updated", System.currentTimeMillis()).put("synced", false);
        Projects.save(this, project, spec.html, spec.iconPng);
        // once published, installed copies keep asking, so keep feeding them
        if (autoUpdate || published > 0) {
            try {
                Server.Response r = Server.send("PUT", Server.BASE + "/p/" + id, Account.token(this), apk,
                        "x-key", project.getString("key"), "x-version-code", String.valueOf(spec.versionCode),
                        "content-type", "application/vnd.android.package-archive");
                if (r.status == 200) {
                    Projects.save(this, project.put("published", spec.versionCode), spec.html, spec.iconPng);
                    note = "published";
                } else {
                    note = r.status == 401 ? "pub_login" : "pub_fail";
                }
            } catch (java.io.IOException e) {
                note = "pub_fail";
            }
        }
        try {
            Projects.push(this, id);
        } catch (Exception e) {
            if (!note.equals("pub_fail")) note = "sync_later"; // retried at the next sync
        }
        return null;
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == PICK_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            fileCallback = null;
        } else if (request == SAVE_APK && result == RESULT_OK && data != null && data.getData() != null && apk != null) {
            try {
                OutputStream out = getContentResolver().openOutputStream(data.getData());
                out.write(apk);
                out.close();
                toast(text(this, "تم الحفظ", "Saved"));
            } catch (Exception e) {
                toast(String.valueOf(e.getMessage()));
            }
        }
    }

    private void toast(final String message) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show();
            }
        });
    }
}
