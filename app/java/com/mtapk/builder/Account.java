package com.mtapk.builder;

import android.content.Context;
import android.content.SharedPreferences;

/** The signed-in user. The token stays on the native side; the page never sees it. */
final class Account {
    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("account", Context.MODE_PRIVATE);
    }

    static String token(Context context) {
        return prefs(context).getString("token", "");
    }

    static String username(Context context) {
        return prefs(context).getString("username", "");
    }

    static boolean admin(Context context) {
        return prefs(context).getBoolean("admin", false);
    }

    static void save(Context context, String token, String username, boolean admin) {
        prefs(context).edit().putString("token", token).putString("username", username).putBoolean("admin", admin).apply();
    }

    static void clear(Context context) {
        prefs(context).edit().clear().apply();
    }
}
