package com.mtapk.builder;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import com.mtapk.core.ApkPackager;
import com.mtapk.core.ApkSignerV2;
import com.mtapk.core.FileCipher;
import com.mtapk.core.Spec;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.util.Locale;

/** Hosts the interface in assets/ui and does the native work it asks for. */
public class MainActivity extends Activity {
    private static final int PICK_FILE = 1, SAVE_APK = 2;

    WebView web;
    volatile byte[] apk;
    private volatile String apkName;
    private boolean building;
    /** True while the "update the app" dialog is up, so it is shown once. */
    private volatile boolean updating;
    /** The robot at the side: whistles now and then, and dances while music plays. */
    private final Handler ui = new Handler(Looper.getMainLooper());
    private ToneGenerator tones;
    private boolean whistling;
    private boolean musicPlaying;
    private boolean resumed;
    private final Runnable whistle = new Runnable() {
        @Override
        public void run() {
            if (!whistling) return;
            playWhistle();
            ui.postDelayed(this, 32000);
        }
    };
    private final Runnable watchMusic = new Runnable() {
        @Override
        public void run() {
            if (!resumed) return;
            checkMusic();
            ui.postDelayed(this, 2000);
        }
    };
    /** "", "published" or "pub_fail": what happened on the update server for the last build. */
    private volatile String note = "";
    private ValueCallback<Uri[]> fileCallback;
    private FrameLayout root;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // a modified or re-signed copy of MT APK does not run; build.sh writes the hash it must carry
        if (!signed(this)) {
            finish();
            System.exit(0);
            return;
        }
        root = new FrameLayout(this);
        root.setFitsSystemWindows(true);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        root.addView(web);
        setContentView(root);
        applyTheme(prefs().getString("theme", "dark"));

        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true); // the guide remembers it was seen
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // The interface is served from memory on its own host, the preview frame included.
                // Block every other navigation so the bridge stays on our own UI page.
                return !Ui.HOST.equals(Uri.parse(url).getHost());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!Ui.HOST.equals(uri.getHost())) return null;
                return Ui.response(MainActivity.this, uri.getPath()); // decrypted, never a file on disk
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
        try {
            android.content.pm.PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            Server.versionCode = info.versionCode;
            Server.versionName = info.versionName;
        } catch (Exception ignored) {
        }
        web.loadUrl("https://" + Ui.HOST + "/index.html");
        Updater.check(this);
        reportInstall();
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

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        ui.postDelayed(watchMusic, 1200);
        // a phone left open all day still hears about a new release (Updater throttles this itself)
        Updater.check(this);
    }

    @Override
    protected void onPause() {
        super.onPause();
        resumed = false;
        ui.removeCallbacks(watchMusic);
        ui.removeCallbacks(whistle);
        setMusic(false);
        stopWhistle();
    }

    /** Music on the phone, from the system's own flag. No microphone, no recording, nothing is heard. */
    private void checkMusic() {
        AudioManager audio = (AudioManager) getSystemService(AUDIO_SERVICE);
        setMusic(audio != null && audio.isMusicActive());
    }

    private void setMusic(final boolean playing) {
        if (playing == musicPlaying) return;
        musicPlaying = playing;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (!isFinishing() && !isDestroyed()) {
                    web.evaluateJavascript("onMusic(" + playing + ")", null);
                }
            }
        });
    }

    /** A short three-note whistle, only when the phone is not silent and the app is in front. */
    private void playWhistle() {
        AudioManager audio = (AudioManager) getSystemService(AUDIO_SERVICE);
        if (audio == null || audio.getRingerMode() == AudioManager.RINGER_MODE_SILENT) return;
        if (audio.getStreamVolume(AudioManager.STREAM_MUSIC) == 0) return;
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    ToneGenerator t = new ToneGenerator(AudioManager.STREAM_MUSIC, 40);
                    t.startTone(ToneGenerator.TONE_PROP_BEEP2, 90);
                    Thread.sleep(130);
                    t.startTone(ToneGenerator.TONE_PROP_ACK, 90);
                    Thread.sleep(130);
                    t.startTone(ToneGenerator.TONE_PROP_BEEP, 120);
                    Thread.sleep(400);
                    t.release();
                } catch (Exception ignored) {
                    // a phone without a tone generator: the robot just stays quiet
                }
            }
        }).start();
    }

    private void startWhistle() {
        if (whistling) return;
        whistling = true;
        ui.postDelayed(whistle, 6000);
    }

    private void stopWhistle() {
        whistling = false;
        ui.removeCallbacks(whistle);
    }

    private SharedPreferences prefs() {
        return getSharedPreferences("settings", MODE_PRIVATE);
    }

    /** Tells the server this phone started the app, and that the version is one it still serves. */
    private void reportInstall() {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject body = new JSONObject()
                            .put("device", android.provider.Settings.Secure.getString(getContentResolver(), android.provider.Settings.Secure.ANDROID_ID))
                            .put("version", Server.versionCode)
                            .put("versionName", Server.versionName)
                            .put("model", Build.MANUFACTURER + " " + Build.MODEL);
                    Server.Response r = Server.send("POST", Server.BASE + "/install", Account.token(MainActivity.this), body.toString().getBytes("UTF-8"),
                            "content-type", "application/json");
                    if (r.status == 426) needsUpdate();
                } catch (Exception ignored) {
                    // offline: try again on the next start
                }
            }
        }).start();
    }

    /** Links the page may hand to the phone: WhatsApp, our own pages, and a site the assistant made. */
    private static boolean openable(String url) {
        if (url == null) return false;
        if (url.startsWith("https://wa.me/") || url.startsWith("https://mtapk.pages.dev")
                || url.startsWith("https://console.firebase.google.com/")) return true;
        // the sites worker's own admin pages, and any site on its own pages.dev subdomain
        return url.startsWith("https://mt-apk-sites.adhm60160.workers.dev/")
                || url.matches("^https://[a-z0-9][a-z0-9-]*\\.pages\\.dev(/.*)?$");
    }

    /** A newer release exists: the page shows the update dialog and the user decides. */
    void offerUpdate(final String json) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (isFinishing() || isDestroyed()) return;
                web.evaluateJavascript("onUpdate(" + JSONObject.quote(json) + ")", null);
            }
        });
    }

    /** The server refused this build: say so in Arabic and offer the update. */
    private void needsUpdate() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (isFinishing() || isDestroyed() || updating) return;
                updating = true;
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle(text(MainActivity.this, "تحديث مطلوب", "Update required"))
                        .setMessage(text(MainActivity.this,
                                "هذا الإصدار من MT APK قديم ولازم تحدّث التطبيق عشان تكمل.",
                                "This version of MT APK is out of date. Update the app to continue."))
                        .setPositiveButton(text(MainActivity.this, "تحديث", "Update"), new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface dialog, int which) {
                                updating = false;
                                Updater.check(MainActivity.this);
                            }
                        })
                        .setNegativeButton(text(MainActivity.this, "إغلاق", "Close"), new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface dialog, int which) {
                                updating = false;
                            }
                        })
                        .setCancelable(false)
                        .show();
            }
        });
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

    private void aiProgress(final int chars) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (!isFinishing() && !isDestroyed()) web.evaluateJavascript("onAiProgress(" + chars + ")", null);
            }
        });
    }

    private void aiDone(final int status, final String text) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (!isFinishing() && !isDestroyed()) {
                    web.evaluateJavascript("onAiDone(" + status + "," + JSONObject.quote(text) + ")", null);
                }
            }
        });
    }

    private class Bridge {
        /** The page is the only one that gets this: scripts in the preview frame must not reach the bridge. */
        private final String secret = Projects.random(16);
        private boolean given;

        private boolean ok(String s) {
            return secret.equals(s);
        }

        @JavascriptInterface
        public synchronized String info() throws Exception {
            if (given) return "{}";
            given = true;
            return new JSONObject()
                    .put("secret", secret)
                    .put("ads", Templates.has(MainActivity.this, "template-ads.apk"))
                    .put("notify", Templates.has(MainActivity.this, "template-notify.apk")
                            && Templates.has(MainActivity.this, "template-notify-ads.apk"))
                    .put("lang", prefs().getString("lang", defaultLanguage()))
                    .put("deviceLang", Locale.getDefault().getLanguage())
                    .put("theme", prefs().getString("theme", "dark"))
                    .put("version", getPackageManager().getPackageInfo(getPackageName(), 0).versionName)
                    .put("user", user())
                    .toString();
        }

        @JavascriptInterface
        public void saveSettings(String s, final String lang, final String theme) {
            if (!ok(s)) return;
            prefs().edit().putString("lang", lang).putString("theme", theme).apply();
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    applyTheme(theme);
                }
            });
        }

        @JavascriptInterface
        public void build(String s, final String json) {
            if (!ok(s)) return;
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
        public void api(String s, final int id, final String method, final String path, final String body) {
            if (!ok(s)) return;
            if (!path.startsWith("/auth/") && !path.startsWith("/admin/") && !path.startsWith("/billing/")
                    && !path.startsWith("/ai/") && !path.startsWith("/site/") && !path.startsWith("/sites/")) return;
            new Thread(new Runnable() {
                @Override
                public void run() {
                    int status = 0;
                    String answer = "{}";
                    try {
                        byte[] bytes = "POST".equals(method) ? body.getBytes("UTF-8") : null;
                        // the sites live on their own worker, the rest of the app on the main one
                        String base = path.startsWith("/site/") || path.startsWith("/sites/") ? Server.SITES_BASE : Server.BASE;
                        Server.Response r = Server.send(method, base + path, Account.token(MainActivity.this),
                                bytes, "content-type", "application/json");
                        status = r.status;
                        if (status == 426) needsUpdate();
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

        /** The robot at the side is on screen: whistle now and then. Off screen or in the back: quiet. */
        @JavascriptInterface
        public void whistle(String s, final boolean on) {
            if (!ok(s)) return;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (on) startWhistle(); else stopWhistle();
                }
            });
        }

        /** Builds an app with the assistant; the answer streams in as it is written. */
        @JavascriptInterface
        public void ai(String s, final String json) {
            if (!ok(s)) return;
            new Thread(new Runnable() {
                @Override
                public void run() {
                    int status = 0;
                    String answer = "";
                    try {
                        java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(Server.BASE + "/ai/generate").openConnection();
                        c.setConnectTimeout(15000);
                        c.setReadTimeout(180000); // a whole app takes a while to write
                        c.setRequestMethod("POST");
                        c.setRequestProperty("x-app-version", String.valueOf(Server.versionCode));
                        c.setRequestProperty("content-type", "application/json");
                        String token = Account.token(MainActivity.this);
                        if (!token.isEmpty()) c.setRequestProperty("authorization", "Bearer " + token);
                        byte[] body = json.getBytes("UTF-8");
                        c.setDoOutput(true);
                        c.setFixedLengthStreamingMode(body.length);
                        OutputStream out = c.getOutputStream();
                        out.write(body);
                        out.close();
                        status = c.getResponseCode();
                        InputStream in = status < 400 ? c.getInputStream() : c.getErrorStream();
                        if (status != 200) {
                            answer = in == null ? "" : new String(ApkPackager.readAll(in), "UTF-8");
                        } else {
                            // the server sends the app as plain text while it is being written
                            StringBuilder text = new StringBuilder();
                            java.io.Reader reader = new java.io.InputStreamReader(in, "UTF-8");
                            char[] buffer = new char[4096];
                            long reported = 0;
                            for (int n; (n = reader.read(buffer)) > 0; ) {
                                text.append(buffer, 0, n);
                                if (text.length() - reported > 1500) {
                                    reported = text.length();
                                    aiProgress(text.length());
                                }
                            }
                            answer = text.toString();
                        }
                        c.disconnect();
                    } catch (Exception e) {
                        status = 0;
                    }
                    aiDone(status, answer);
                }
            }).start();
        }

        /** Forget the session on this device. */
        @JavascriptInterface
        public void signOut(String s) {
            if (!ok(s)) return;
            Account.clear(MainActivity.this);
            apk = null;
        }

        /** Brings the account's signing key and projects to this device; answers with onSynced(ok). */
        @JavascriptInterface
        public void sync(String s) {
            if (!ok(s)) return;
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
        public String device(String s) {
            if (!ok(s)) return "";
            return android.provider.Settings.Secure.getString(getContentResolver(), android.provider.Settings.Secure.ANDROID_ID);
        }

        /** The newer release found on this start, or "" when there is none. */
        @JavascriptInterface
        public String updateInfo() {
            String found = Updater.found();
            return found == null ? "" : found;
        }

        /** «تحديث مباشر»: download the newer release and let the system installer apply it. */
        @JavascriptInterface
        public void installUpdate(String s) {
            if (!ok(s)) return;
            Updater.install(MainActivity.this);
        }

        @JavascriptInterface
        public void openUrl(String s, String url) {
            if (!ok(s) || !openable(url)) return;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (Exception e) {
                toast(String.valueOf(e.getMessage()));
            }
        }

        @JavascriptInterface
        public String projectHtml(String s, String id) throws Exception {
            if (!ok(s)) return "";
            JSONObject p = Projects.load(MainActivity.this, id);
            if (p == null || !p.optString("owner").equals(Account.username(MainActivity.this))) return "";
            return Base64.encodeToString(Projects.html(MainActivity.this, id), Base64.NO_WRAP);
        }

        @JavascriptInterface
        public void saveDraft(String s, String text) {
            if (ok(s) && text.length() < 1000000) prefs().edit().putString("draft", text).apply();
        }

        @JavascriptInterface
        public String loadDraft(String s) {
            return ok(s) ? prefs().getString("draft", "") : "";
        }

        @JavascriptInterface
        public String projects(String s) throws Exception {
            if (!ok(s)) return "";
            return Projects.list(MainActivity.this).toString();
        }

        @JavascriptInterface
        public void deleteProject(String s, final String id) {
            if (!ok(s)) return;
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
        public void install(String s) {
            if (!ok(s)) return;
            try {
                if (apk != null) Installer.install(MainActivity.this, apk);
            } catch (Exception e) {
                toast(text(MainActivity.this, "فشل التثبيت: ", "Install failed: ") + e.getMessage());
            }
        }

        @JavascriptInterface
        public void save(String s) {
            if (!ok(s)) return;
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

    /**
     * True when this copy carries the certificate the release was signed with. Only a clear mismatch
     * stops the app: anything that cannot be read lets it run, so a strange device cannot brick it.
     */
    private static boolean signed(Context context) {
        if (Sign.SHA256.isEmpty()) return true; // a build with no certificate to compare against
        try {
            PackageInfo info = context.getPackageManager()
                    .getPackageInfo(context.getPackageName(), PackageManager.GET_SIGNATURES);
            Signature[] signatures = info.signatures;
            if (signatures == null || signatures.length == 0) return true;
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(signatures[0].toByteArray());
            StringBuilder hex = new StringBuilder();
            for (byte b : digest) hex.append(String.format(Locale.ROOT, "%02X", b));
            return Sign.SHA256.equalsIgnoreCase(hex.toString());
        } catch (Exception e) {
            return true;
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
        spec.orientation = o.optString("orientation", "auto");
        JSONArray permissions = o.getJSONArray("permissions");
        for (int i = 0; i < permissions.length(); i++) spec.permissions.add(permissions.getString(i));
        boolean isHtml = !o.has("url");
        spec.protect = o.optBoolean("protect"); // «حماية الملف»: the page is encrypted, and a re-signed copy refuses to run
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
        JSONObject adsConfig = o.optJSONObject("ads");
        if (adsConfig != null) {
            Spec.Ads ads = new Spec.Ads();
            ads.provider = adsConfig.optString("provider");
            ads.appId = adsConfig.optString("appId").trim();
            ads.banner = adsConfig.optString("banner").trim();
            ads.interstitial = adsConfig.optString("interstitial").trim();
            ads.rewarded = adsConfig.optString("rewarded").trim();
            ads.bannerTop = adsConfig.optBoolean("bannerTop");
            ads.interval = adsConfig.optInt("interval", 3);
            if (!isHtml) ads.rewarded = "";
            spec.ads = ads;
        }
        JSONObject notifyConfig = o.optJSONObject("notify");
        if (notifyConfig != null) {
            Spec.Notify notify = new Spec.Notify();
            notify.appId = notifyConfig.optString("appId").trim();
            notify.apiKey = notifyConfig.optString("apiKey").trim();
            notify.projectId = notifyConfig.optString("projectId").trim();
            notify.senderId = notifyConfig.optString("senderId").trim();
            notify.storageBucket = notifyConfig.optString("storageBucket").trim();
            spec.notify = notify;
        }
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
        Keys keys;
        try {
            keys = Keys.load(this);
        } catch (java.io.IOException e) {
            return "offline";
        }
        if (spec.protect) {
            // both come from the app's own signing certificate, so neither is kept in the APK
            try {
                byte[] certificate = keys.cert.getEncoded();
                spec.protectKey = FileCipher.key(certificate);
                spec.signatureHash = FileCipher.fingerprint(certificate);
            } catch (Exception e) {
                return "err_protect";
            }
        }

        // subscription: updates are for subscribers, and creations are counted on the server
        Server.Response st;
        try {
            st = Server.send("GET", Server.BASE + "/billing/status", Account.token(this), null);
        } catch (java.io.IOException e) {
            return "offline";
        }
        if (st.status == 401) return "err_login";
        if (st.status != 200) return "offline";
        JSONObject plan = new JSONObject(st.body);
        boolean admin = plan.getBoolean("admin");
        if (spec.ads != null && !admin && !plan.getBoolean("active")) return "err_ads_sub";
        if (!admin && !plan.getBoolean("active")) {
            if (project.optInt("versionCode", 0) > 0) return "err_sub";
            autoUpdate = false;
        }
        if (!admin) {
            try {
                Server.Response use = Server.send("POST", Server.BASE + "/billing/use", Account.token(this),
                        new JSONObject().put("id", Projects.random(16)).toString().getBytes("UTF-8"),
                        "content-type", "application/json");
                if (use.status == 402) return plan.getBoolean("active") ? "err_quota_day" : "err_quota";
                if (use.status != 200) return "offline";
            } catch (java.io.IOException e) {
                return "offline";
            }
        }
        if (autoUpdate) spec.updateUrl = Server.BASE + "/p/" + id;

        if (spec.ads != null && !Templates.has(this, "template-ads.apk")) return "err_ads_missing";
        // four templates: plain, ads, notifications, and both together
        String asset = spec.ads != null
                ? (spec.notify != null ? "template-notify-ads.apk" : "template-ads.apk")
                : (spec.notify != null ? "template-notify.apk" : "template.apk");
        if (!Templates.has(this, asset)) return spec.notify != null ? "err_notify_missing" : "err_ads_missing";
        byte[] template;
        try {
            template = Templates.read(this, asset); // carried encrypted: opened here, in memory
        } catch (Exception e) {
            return "err_template";
        }
        apk = ApkSignerV2.sign(ApkPackager.build(template, spec), keys.key, keys.cert);
        apkName = spec.appName.trim().replaceAll("[\\\\/:*?\"<>|]", "_") + "-" + spec.versionName.trim() + ".apk";

        project.put("type", isHtml ? "html" : "url").put("url", isHtml ? "" : spec.url)
                .put("appName", spec.appName.trim()).put("packageName", spec.packageName)
                .put("versionName", spec.versionName.trim()).put("versionCode", spec.versionCode)
                .put("permissions", o.getJSONArray("permissions")).put("autoUpdate", autoUpdate)
                .put("circle", o.optBoolean("circle")).put("orientation", spec.orientation)
                .put("ads", adsConfig == null ? JSONObject.NULL : adsConfig)
                .put("notify", notifyConfig == null ? JSONObject.NULL : notifyConfig)
                .put("protect", spec.protect)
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
