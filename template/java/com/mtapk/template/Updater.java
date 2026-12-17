package com.mtapk.template;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** On start: if the owner published a newer version, download it and ask Android to install it. */
final class Updater extends Thread {
    private final Activity activity;
    private final String address;

    Updater(Activity activity, String address) {
        this.activity = activity;
        this.address = address;
    }

    @Override
    public void run() {
        try {
            if (!address.startsWith("https://")) return;
            JSONObject latest = new JSONObject(new String(get(address), "UTF-8"));
            int current = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionCode;
            if (latest.getInt("versionCode") <= current) return;
            activity.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Toast.makeText(activity, "يوجد تحديث جديد، جاري التنزيل…", Toast.LENGTH_LONG).show();
                }
            });
            install(get(latest.getString("url")));
        } catch (Exception ignored) {
            // offline or nothing published: the app keeps working and checks again next start
        }
    }

    private void install(byte[] apk) throws IOException {
        PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
                new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(activity.getPackageName()); // refuse anything but an update of this app
        if (Build.VERSION.SDK_INT >= 31) {
            try {
                PackageInstaller.SessionParams.class.getMethod("setRequireUserAction", int.class).invoke(params, 2);
            } catch (Exception ignored) {
            }
        }
        int id = installer.createSession(params);
        PackageInstaller.Session session = installer.openSession(id);
        OutputStream out = session.openWrite("app", 0, apk.length);
        out.write(apk);
        session.fsync(out);
        out.close();
        int mutable = Build.VERSION.SDK_INT >= 31 ? 0x02000000 /* FLAG_MUTABLE */ : 0;
        PendingIntent callback = PendingIntent.getBroadcast(activity, id,
                new Intent(activity, UpdateReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | mutable);
        session.commit(callback.getIntentSender());
        session.close();
    }

    private static byte[] get(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            InputStream in = c.getInputStream();
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) > 0; ) bytes.write(buffer, 0, n);
            return bytes.toByteArray();
        } finally {
            c.disconnect();
        }
    }
}
