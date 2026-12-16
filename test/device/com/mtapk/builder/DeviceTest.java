package com.mtapk.builder;

import android.app.Activity;
import android.app.Instrumentation;
import android.graphics.Bitmap;
import android.os.Bundle;

import com.mtapk.core.ApkPackager;
import com.mtapk.core.ApkSignerV2;
import com.mtapk.core.Spec;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

/** Runs inside the MT APK app on a device: generates an app exactly like the build button does. */
public class DeviceTest extends Instrumentation {
    @Override
    public void onCreate(Bundle arguments) {
        super.onCreate(arguments);
        start();
    }

    @Override
    public void onStart() {
        Bundle result = new Bundle();
        try {
            Spec spec = new Spec();
            spec.appName = "تجربة HTML";
            spec.packageName = "com.example.devicesample";
            spec.versionName = "1.0";
            spec.html = "<meta charset=utf-8><h1 style='font-size:48px'>يعمل ✅ MT APK</h1>".getBytes("UTF-8");
            Bitmap icon = Bitmap.createBitmap(432, 432, Bitmap.Config.ARGB_8888);
            icon.eraseColor(0xffc0392b);
            ByteArrayOutputStream png = new ByteArrayOutputStream();
            icon.compress(Bitmap.CompressFormat.PNG, 100, png);
            spec.iconPng = png.toByteArray();
            InputStream in = getTargetContext().getAssets().open("template.apk");
            byte[] template = ApkPackager.readAll(in);
            in.close();
            Keys keys = Keys.load(getTargetContext());
            keys = Keys.load(getTargetContext()); // second time reads the saved key
            FileOutputStream out = new FileOutputStream(new File(getTargetContext().getExternalFilesDir(null), "sample.apk"));
            out.write(ApkSignerV2.sign(ApkPackager.build(template, spec), keys.key, keys.cert));
            out.close();
            result.putString("stream", "GENERATED");
            finish(Activity.RESULT_OK, result);
        } catch (Throwable t) {
            result.putString("stream", "FAILED " + android.util.Log.getStackTraceString(t));
            finish(Activity.RESULT_CANCELED, result);
        }
    }
}
