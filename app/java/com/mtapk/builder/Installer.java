package com.mtapk.builder;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

import java.io.IOException;
import java.io.OutputStream;

final class Installer {
    static void install(Context context, byte[] apk) throws IOException {
        PackageInstaller installer = context.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
                new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        if (Build.VERSION.SDK_INT >= 31) {
            // Lets Android 12+ apply our own updates without asking again, when it allows it.
            try {
                PackageInstaller.SessionParams.class.getMethod("setRequireUserAction", int.class)
                        .invoke(params, 2 /* USER_ACTION_NOT_REQUIRED */);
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
        PendingIntent callback = PendingIntent.getBroadcast(context, id,
                new Intent(context, InstallReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | mutable);
        session.commit(callback.getIntentSender());
        session.close();
    }
}
