package com.mtapk.builder;

import android.app.Activity;
import android.app.ProgressDialog;
import android.widget.Toast;

import com.mtapk.core.ApkPackager;

import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * On start: if the site has a newer release, the app offers it. Nothing is installed unless the
 * user picks «تحديث مباشر»; the other choice opens the site.
 *
 * Both the number and the download address come from the site itself, so the app never asks GitHub
 * and does not care what the repo's visibility is. When the site cannot answer, nothing happens and
 * the next start tries again.
 */
final class Updater {
    /** A phone left open all day still hears about a release: one look every ten minutes at most. */
    private static final long EVERY = 10 * 60 * 1000L;
    private static volatile long looked;
    /** The newer release found on this start, as {"version":N,"url":"…"}, or null. */
    private static volatile String found;
    private static volatile boolean looking;

    static String found() {
        return found;
    }

    static void check(final Activity activity) {
        if (looking) return;
        if (looked != 0 && System.currentTimeMillis() - looked < EVERY) return;
        looking = true;
        looked = System.currentTimeMillis();
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    int current = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionCode;
                    // the site is the only source: it knows the newest release and hands out the file
                    JSONObject known = fromSite();
                    if (known == null) return;
                    int latest = known.optInt("version", 0);
                    String url = known.optString("url", "");
                    if (latest <= current || url.length() == 0) return;
                    found = new JSONObject().put("version", latest).put("url", url).toString();
                    if (activity instanceof MainActivity) ((MainActivity) activity).offerUpdate(found);
                } catch (Exception ignored) {
                    // offline or no release yet: try again on the next start
                } finally {
                    looking = false;
                }
            }
        }).start();
    }

    /** {version, url} from the site, or null when it cannot say. */
    private static JSONObject fromSite() {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(Server.SITES_BASE + "/version").openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(8000);
            c.setRequestProperty("User-Agent", "MT APK");
            if (c.getResponseCode() != 200) return null;
            InputStream in = c.getInputStream();
            byte[] data = ApkPackager.readAll(in);
            in.close();
            JSONObject o = new JSONObject(new String(data, "UTF-8"));
            return o.optInt("version", 0) > 0 ? o : null;
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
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
