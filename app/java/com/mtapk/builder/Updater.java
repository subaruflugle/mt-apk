package com.mtapk.builder;

import android.app.Activity;
import android.app.ProgressDialog;
import android.widget.Toast;

import com.mtapk.core.ApkPackager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * On start: if GitHub has a newer release (tag build-N), the app offers it. Nothing is installed
 * unless the user picks «تحديث مباشر»; the other choice opens the site.
 */
final class Updater {
    private static final String LATEST = "https://api.github.com/repos/subaruflugle/mt-apk/releases/latest";
    /** The newer release found on this start, as {"version":N,"url":"…"}, or null. */
    private static volatile String found;
    private static volatile boolean looking;

    static String found() {
        return found;
    }

    static void check(final Activity activity) {
        if (looking) return;
        looking = true;
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject release = new JSONObject(new String(get(LATEST), "UTF-8"));
                    int latest = Integer.parseInt(release.getString("tag_name").replace("build-", ""));
                    int current = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionCode;
                    if (latest <= current) return;
                    JSONArray assets = release.getJSONArray("assets");
                    for (int i = 0; i < assets.length(); i++) {
                        String url = assets.getJSONObject(i).getString("browser_download_url");
                        if (url.endsWith(".apk")) {
                            found = new JSONObject().put("version", latest).put("url", url).toString();
                            if (activity instanceof MainActivity) ((MainActivity) activity).offerUpdate(found);
                            return;
                        }
                    }
                } catch (Exception ignored) {
                    // offline or no release yet: try again next start
                } finally {
                    looking = false;
                }
            }
        }).start();
    }

    /** The user picked the direct install: download the newer release and hand it to the installer. */
    static void install(final Activity activity) {
        String known = found;
        if (known == null) {
            Toast.makeText(activity, MainActivity.text(activity, "مفيش تحديث متاح دلوقتي.", "No update available right now."), Toast.LENGTH_LONG).show();
            return;
        }
        try {
            update(activity, new JSONObject(known).getString("url"));
        } catch (Exception e) {
            Toast.makeText(activity, String.valueOf(e.getMessage()), Toast.LENGTH_LONG).show();
        }
    }

    private static void update(final Activity activity, String url) {
        final ProgressDialog[] dialog = new ProgressDialog[1];
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (!activity.isFinishing())
                    dialog[0] = ProgressDialog.show(activity, MainActivity.text(activity, "تحديث جديد", "New update"),
                            MainActivity.text(activity, "جاري تنزيل أحدث إصدار…", "Downloading the latest version…"), true, true);
            }
        });
        String failure = null;
        try {
            Installer.install(activity, get(url));
        } catch (Exception e) {
            failure = String.valueOf(e.getMessage());
        }
        final String error = failure;
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (activity.isFinishing() || activity.isDestroyed()) return;
                if (dialog[0] != null) dialog[0].dismiss();
                if (error != null) Toast.makeText(activity, MainActivity.text(activity, "فشل التحديث: ", "Update failed: ") + error, Toast.LENGTH_LONG).show();
            }
        });
    }

    private static byte[] get(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            InputStream in = c.getInputStream();
            byte[] data = ApkPackager.readAll(in);
            in.close();
            return data;
        } finally {
            c.disconnect();
        }
    }
}
