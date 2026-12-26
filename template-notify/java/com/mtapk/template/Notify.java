package com.mtapk.template;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.google.android.gms.tasks.OnCompleteListener;
import com.google.android.gms.tasks.Task;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * Firebase notifications for an app built with the user's own google-services.json.
 * The builder writes that file's values into assets/firebase.json; this class turns them into the
 * Firebase app (the same options the google-services plugin would put in the resources), keeps the
 * FCM token and hands it to the page: MTNotify.getToken(), and window.onMTToken(token) when it changes.
 */
final class Notify {
    private static final String FILE = "firebase.json";
    private static final String PREFS = "mt_notify";
    private static final String CHANNEL = "mt_notify";
    private static WebView web;
    private static JSONObject cached;

    /** Called from MainActivity.onCreate, before the page loads. */
    static void init(Activity activity, WebView view) {
        web = view;
        view.addJavascriptInterface(new Api(), "MTNotify");
        channel(activity);
        if (ensure(activity) != null) fetch(activity.getApplicationContext());
    }

    /** The Firebase app, or null when this APK was built without a Firebase config. */
    static FirebaseApp ensure(Context context) {
        context = context.getApplicationContext();
        try {
            return FirebaseApp.getInstance();
        } catch (IllegalStateException ignored) {
        }
        JSONObject config = config(context);
        if (config == null) return null;
        try {
            FirebaseOptions.Builder options = new FirebaseOptions.Builder()
                    .setApplicationId(config.getString("appId"))
                    .setApiKey(config.getString("apiKey"))
                    .setProjectId(config.getString("projectId"))
                    .setGcmSenderId(config.optString("senderId"));
            String bucket = config.optString("storageBucket");
            if (!bucket.isEmpty()) options.setStorageBucket(bucket);
            return FirebaseApp.initializeApp(context, options.build());
        } catch (Exception e) {
            return null;
        }
    }

    /** A new token: keep it for the page and tell the page now. */
    static void saved(Context context, String token) {
        if (token == null || token.isEmpty()) return;
        prefs(context).edit().putString("token", token).apply();
        dispatch(token);
    }

    /** The page has loaded: hand it the token we already have, or ask Firebase for one. */
    static void pageLoaded() {
        WebView view = web;
        if (view == null) return;
        String token = token(view.getContext());
        if (!token.isEmpty()) dispatch(token);
        else fetch(view.getContext().getApplicationContext());
    }

    /** Shows a message that arrived for this app. Nothing happens without the notification permission. */
    static void show(Context context, String title, String body) {
        if ((title == null || title.isEmpty()) && (body == null || body.isEmpty())) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission("android.permission.POST_NOTIFICATIONS")
                != PackageManager.PERMISSION_GRANTED) return;
        channel(context);
        Intent open = new Intent(context, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(context, CHANNEL) : new Notification.Builder(context);
        builder.setSmallIcon(context.getApplicationInfo().icon)
                .setContentTitle(title == null ? "" : title)
                .setContentText(body == null ? "" : body)
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(context, 0, open, flags));
        try {
            manager.notify((int) (System.currentTimeMillis() & 0x7fffffff), builder.build());
        } catch (Exception ignored) {
        }
    }

    private static void fetch(final Context context) {
        FirebaseApp app = ensure(context);
        if (app == null) return;
        try {
            FirebaseMessaging.getInstance(app).getToken().addOnCompleteListener(new OnCompleteListener<String>() {
                @Override
                public void onComplete(Task<String> task) {
                    if (task.isSuccessful()) saved(context, task.getResult());
                }
            });
        } catch (Exception ignored) {
        }
    }

    /** Hands the token to the page, so the app's own code can send it to its server. */
    private static void dispatch(final String token) {
        final WebView view = web;
        if (view == null) return;
        view.post(new Runnable() {
            @Override
            public void run() {
                view.evaluateJavascript("(function(t){window.__mtToken=t;"
                        + "try{window.dispatchEvent(new CustomEvent('mttoken',{detail:t}));}catch(e){}"
                        + "if(typeof window.onMTToken==='function')window.onMTToken(t);})("
                        + JSONObject.quote(token) + ")", null);
            }
        });
    }

    private static void channel(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) manager.createNotificationChannel(
                new NotificationChannel(CHANNEL, "Notifications", NotificationManager.IMPORTANCE_DEFAULT));
    }

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static String token(Context context) {
        return prefs(context).getString("token", "");
    }

    private static synchronized JSONObject config(Context context) {
        if (cached != null) return cached;
        try {
            InputStream in = context.getAssets().open(FILE);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            in.close();
            cached = new JSONObject(out.toString("UTF-8"));
            return cached;
        } catch (Exception e) {
            return null;
        }
    }

    /** MTNotify.getToken() in the page's own script. */
    public static final class Api {
        @JavascriptInterface
        public String getToken() {
            WebView view = web;
            if (view == null) return "";
            String token = token(view.getContext());
            if (token.isEmpty()) fetch(view.getContext().getApplicationContext());
            return token;
        }
    }
}
