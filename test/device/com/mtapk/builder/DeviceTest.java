package com.mtapk.builder;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.webkit.ValueCallback;

import java.io.File;
import java.io.FileOutputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Runs inside MT APK on a device: fills the real form, presses build and keeps the APK. */
public class DeviceTest extends Instrumentation {
    private String phase, account, phone;

    @Override
    public void onCreate(Bundle arguments) {
        super.onCreate(arguments);
        phase = arguments.getString("phase", "create");
        account = arguments.getString("user");
        phone = arguments.getString("phone");
        start();
    }

    @Override
    public void onStart() {
        Bundle result = new Bundle();
        try {
            MainActivity activity = (MainActivity) startActivitySync(new Intent(getTargetContext(), MainActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            waitFor(activity, "typeof applySettings", "\"function\"");
            String outcome = "GENERATED";
            if (phase.equals("create") && !signIn(activity, true)) {
                outcome = "SKIPPED (sign-ups are closed)";
            } else if (phase.equals("delete")) {
                js(activity, "JSON.parse(bridge.projects()).forEach(function(p){bridge.deleteProject(p.id)})");
                waitFor(activity, "bridge.projects()", "\"[]\"");
                js(activity, "api('DELETE','/auth/me',null,function(e){window.gone=!e})"); // remove the test user
                waitFor(activity, "!!window.gone", "true");
            } else {
                buildApp(activity);
                if (phase.equals("create")) buildProtected(activity);
            }
            result.putString("stream", outcome);
            finish(Activity.RESULT_OK, result);
        } catch (Throwable t) {
            result.putString("stream", "FAILED " + android.util.Log.getStackTraceString(t));
            finish(Activity.RESULT_CANCELED, result);
        }
    }

    /** Signs up the throwaway account on the real server, or signs back into it. */
    private boolean signIn(MainActivity activity, boolean signUp) throws Exception {
        js(activity, (signUp ? "document.getElementById('login-switch').click();" : "")
                + "document.getElementById('login-user').value='" + account + "';"
                + "document.getElementById('login-phone').value='" + phone + "';"
                + "document.getElementById('login-pass').value='ci-password-1';"
                + "document.getElementById('login-submit').click()");
        waitFor(activity, "!!user || document.getElementById('toast-message').textContent===t('closed')", "true");
        return "true".equals(js(activity, "!!user"));
    }

    /** "create" makes a new HTML project; "update" publishes a new version of it. */
    private void buildApp(MainActivity activity) throws Exception {
        boolean update = phase.equals("update");
        if (update) {
            // the app's data was wiped: the project and the signing key must come back from the account
            if (!signIn(activity, false)) throw new AssertionError("cannot sign in again");
            // the protected sample is a second project in the same account: pick ours by package
            waitFor(activity, "JSON.parse(bridge.projects()).filter(function(p){return p.packageName==='com.example.devicesample'}).length", "1");
        }
        js(activity, update ? "openForm('html', JSON.parse(bridge.projects()).filter(function(p){return p.packageName==='com.example.devicesample'})[0])"
                : "openForm('html', null)");
        js(activity, "htmlFile={name:'a.html',base64:btoa(unescape(encodeURIComponent("
                + "\"<meta charset=utf-8><h1 style='font-size:48px'>يعمل ✅ MT APK</h1>\")))};");
        if (!update) {
            js(activity, "document.getElementById('html-name').value='تجربة HTML';"
                    + "document.getElementById('html-pkg').value='com.example.devicesample';"
                    + "var i=new Image();i.onload=function(){setIconImage('html',i)};i.src='logo.png';");
        }
        waitFor(activity, "!!icons.html.image", "true");
        js(activity, "document.querySelector('[data-build=html]').click()");
        if (update) {
            waitFor(activity, "document.getElementById('toast-message').textContent===t('err_sub')", "true");
            return;
        }
        waitFor(activity, "document.getElementById('dialog-actions').classList.contains('hidden')", "false");
        if (activity.apk == null) throw new AssertionError("no apk");
        FileOutputStream out = new FileOutputStream(new File(getTargetContext().getExternalFilesDir(null), "sample.apk"));
        out.write(activity.apk);
        out.close();
    }

    /** A second app from the same engine with «حماية الملف» on: the device test proves it still opens. */
    private void buildProtected(MainActivity activity) throws Exception {
        js(activity, "openForm('html', null)");
        js(activity, "htmlFile={name:'a.html',base64:btoa(unescape(encodeURIComponent("
                + "\"<meta charset=utf-8><h1 style='font-size:48px'>محمي ✅ MT APK</h1>\")))};");
        js(activity, "document.getElementById('html-name').value='تجربة محمية';"
                + "document.getElementById('html-pkg').value='com.example.lockedtest';"
                + "document.getElementById('html-protect').checked=true;"
                + "var i=new Image();i.onload=function(){setIconImage('html',i)};i.src='logo.png';");
        waitFor(activity, "!!icons.html.image", "true");
        js(activity, "document.querySelector('[data-build=html]').click()");
        waitFor(activity, "document.getElementById('dialog-actions').classList.contains('hidden')", "false");
        if (activity.apk == null) throw new AssertionError("no protected apk");
        FileOutputStream out = new FileOutputStream(new File(getTargetContext().getExternalFilesDir(null), "locked.apk"));
        out.write(activity.apk);
        out.close();
    }

    private String js(final MainActivity activity, final String script) throws InterruptedException {
        final String[] value = new String[1];
        final CountDownLatch done = new CountDownLatch(1);
        runOnMainSync(new Runnable() {
            @Override
            public void run() {
                activity.web.evaluateJavascript(script, new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String v) {
                        value[0] = v;
                        done.countDown();
                    }
                });
            }
        });
        if (!done.await(20, TimeUnit.SECONDS)) throw new AssertionError("page did not answer");
        return value[0];
    }

    private void waitFor(MainActivity activity, String script, String expected) throws InterruptedException {
        for (int i = 0; i < 100; i++) {
            if (expected.equals(js(activity, script))) return;
            Thread.sleep(300);
        }
        throw new AssertionError("timeout: " + script);
    }
}
