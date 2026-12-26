package com.mtapk.template;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.local";
    private WebView web;
    private LinearLayout root;
    private ValueCallback<Uri[]> fileCallback;
    private static JSONObject settings;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // «حماية الملف»: a re-signed or edited copy closes here, before anything is shown
        if (!Guard.ok(this, config())) {
            finish();
            System.exit(0);
            return;
        }
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setFitsSystemWindows(true);
        web = new WebView(this);
        root.addView(web, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String page = Protected.html(MainActivity.this);
                if (page != null) {
                    return new WebResourceResponse("text/html", "UTF-8",
                            new ByteArrayInputStream(page.getBytes(StandardCharsets.UTF_8)));
                }
                try {
                    return new WebResourceResponse("text/html", null, getAssets().open("site/index.html"));
                } catch (IOException e) {
                    return null;
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                Notify.pageLoaded();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("file:")) return false;
                try {
                    Intent i = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                    i.addCategory(Intent.CATEGORY_BROWSABLE);
                    i.setComponent(null);
                    i.setSelector(null);
                    startActivity(i);
                } catch (Exception ignored) {
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                List<String> granted = new ArrayList<String>();
                for (String r : request.getResources()) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && has(Manifest.permission.CAMERA)) granted.add(r);
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && has(Manifest.permission.RECORD_AUDIO)) granted.add(r);
                }
                if (granted.isEmpty()) request.deny();
                else request.grant(granted.toArray(new String[0]));
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                callback.invoke(origin, has(Manifest.permission.ACCESS_FINE_LOCATION)
                        || has(Manifest.permission.ACCESS_COARSE_LOCATION), false);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), 1);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });

        web.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String agent, String disposition, String mime, long length) {
                try {
                    DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
                    String name = URLUtil.guessFileName(url, disposition, mime);
                    r.addRequestHeader("User-Agent", agent);
                    String cookie = CookieManager.getInstance().getCookie(url);
                    if (cookie != null) r.addRequestHeader("Cookie", cookie);
                    r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                    ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(r);
                    Toast.makeText(MainActivity.this, name, Toast.LENGTH_SHORT).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "تعذر التحميل", Toast.LENGTH_SHORT).show();
                }
            }
        });

        Notify.init(this, web);
        askPermissions();
        if (state != null) web.restoreState(state);
        else load();
    }

    /** assets/config.json, read once. */
    private JSONObject config() {
        if (settings != null) return settings;
        try {
            InputStream in = getAssets().open("config.json");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            in.close();
            settings = new JSONObject(out.toString("UTF-8"));
        } catch (Exception e) {
            settings = null;
        }
        return settings;
    }

    private void load() {
        try {
            JSONObject config = config();
            if (config == null) throw new IOException("no config");
            boolean internet = declared().contains(Manifest.permission.INTERNET);
            if (!config.isNull("url")) web.loadUrl(config.getString("url"));
            // An https origin lets camera/location work; without INTERNET fall back to the asset file.
            else if (Protected.has(this)) {
                // a protected build has no page on disk: it is decrypted into memory only
                String page = Protected.html(this);
                if (page == null) throw new IOException("protected page");
                web.loadDataWithBaseURL(internet ? "https://" + HOST + "/" : "file:///android_asset/",
                        page, "text/html", "UTF-8", null);
            }
            else if (internet) web.loadUrl("https://" + HOST + "/index.html");
            else web.loadUrl("file:///android_asset/site/index.html");
            Ads.init(this, root, web, config.optJSONObject("ads"), config.isNull("url"));
            if (config.has("update")) new Updater(this, config.getString("update")).start();
        } catch (Exception e) {
            web.loadData("config error", "text/plain", "UTF-8");
        }
    }

    private List<String> declared() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_PERMISSIONS);
            if (info.requestedPermissions != null) return Arrays.asList(info.requestedPermissions);
        } catch (PackageManager.NameNotFoundException ignored) {
        }
        return new ArrayList<String>();
    }

    private boolean has(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private void askPermissions() {
        List<String> declared = declared();
        List<String> ask = new ArrayList<String>();
        // POST_NOTIFICATIONS is spelled out: the template compiles against android-23, which has no such field
        for (String p : new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO,
                Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.WRITE_EXTERNAL_STORAGE, "android.permission.POST_NOTIFICATIONS"}) {
            if (declared.contains(p) && !has(p)) ask.add(p);
        }
        if (!ask.isEmpty()) requestPermissions(ask.toArray(new String[0]), 2);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == 1 && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            fileCallback = null;
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        Ads.onResume();
    }

    @Override
    protected void onPause() {
        Ads.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        Ads.onDestroy();
        super.onDestroy();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
