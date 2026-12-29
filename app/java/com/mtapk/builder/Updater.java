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
 *
 * The tag is read from the releases page's redirect first, because GitHub's API answers only 60
 * requests an hour per address and a phone behind a carrier's shared address used to get nothing
 * back at all, silently. The API is still tried second, in case the redirect ever changes.
 */
final class Updater {
    private static final String LATEST = "https://api.github.com/repos/subaruflugle/mt-apk/releases/latest";
    private static final String LATEST_PAGE = "https://github.com/subaruflugle/mt-apk/releases/latest";
    private static final String TAG = "https://github.com/subaruflugle/mt-apk/releases/tag/build-";
    private static final String DOWNLOAD = "https://github.com/subaruflugle/mt-apk/releases/download/build-";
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
                    int latest = 0;
                    String url = null;
                    // our own worker first: the phone already reaches it for everything else, and it
                    // keeps the answer to hand when GitHub itself will not answer this address
                    JSONObject known = fromWorker();
                    if (known != null) {
                        latest = known.optInt("version", 0);
                        url = known.optString("url", "");
                        if (url.length() == 0) url = null;
                    }
                    // GitHub itself is asked only when our own worker cannot answer: the repo is
                    // private now and a phone carries no key, so those answers come back empty
                    if (latest <= 0 || url == null) {
                        int fromPage = tagFromPage();
                        if (fromPage > 0) {
                            latest = fromPage;
                            url = DOWNLOAD + fromPage + "/mt-apk.apk";
                        } else {
                            JSONObject release = new JSONObject(new String(get(LATEST), "UTF-8"));
                            latest = Integer.parseInt(release.getString("tag_name").replace("build-", ""));
                            JSONArray assets = release.getJSONArray("assets");
                            for (int i = 0; i < assets.length(); i++) {
                                String asset = assets.getJSONObject(i).getString("browser_download_url");
                                if (asset.endsWith(".apk")) {
                                    url = asset;
                                    break;
                                }
                            }
                        }
                    }
                    if (latest <= current || url == null) return;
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

    /** {version, url} from the sites worker, or null when it cannot say. */
    private static JSONObject fromWorker() {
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

    /** The number in build-N, read from where GitHub's releases page sends the browser. */
    private static int tagFromPage() {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(LATEST_PAGE).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent", "MT APK");
            if (c.getResponseCode() / 100 != 3) return 0;
            String where = c.getHeaderField("Location");
            if (where == null) return 0;
            int at = where.lastIndexOf("/releases/tag/build-");
            if (at < 0) return 0;
            return Integer.parseInt(where.substring(at + "/releases/tag/build-".length()).trim());
        } catch (Exception e) {
            return 0;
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
