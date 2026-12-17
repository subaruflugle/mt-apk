package com.mtapk.builder;

import android.content.Context;
import android.util.Base64;

import com.mtapk.core.ApkPackager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.security.SecureRandom;

/** Saved HTML projects (private storage) and their copy on the update server. */
final class Projects {
    private static File root(Context context) {
        return new File(context.getFilesDir(), "projects");
    }

    static String random(int bytes) {
        byte[] b = new byte[bytes];
        new SecureRandom().nextBytes(b);
        StringBuilder s = new StringBuilder();
        for (byte v : b) s.append(String.format(java.util.Locale.ROOT, "%02x", v & 0xff));
        return s.toString();
    }

    /** Null if there is no such project. */
    static JSONObject load(Context context, String id) throws Exception {
        if (!id.matches("[0-9a-f]{32}")) return null;
        File file = new File(root(context), id + "/project.json");
        return file.exists() ? new JSONObject(new String(read(file), "UTF-8")) : null;
    }

    static JSONArray list(Context context) throws Exception {
        JSONArray all = new JSONArray();
        String[] ids = root(context).list();
        if (ids == null) return all;
        for (String id : ids) {
            JSONObject p = load(context, id);
            if (p == null || !p.optString("owner").equals(Account.username(context))) continue;
            p.remove("key"); // the page never needs it
            File icon = new File(root(context), id + "/icon.png");
            p.put("icon", Base64.encodeToString(read(icon), Base64.NO_WRAP));
            all.put(p);
        }
        return all;
    }

    static boolean packageUsed(Context context, String packageName) throws Exception {
        String[] ids = root(context).list();
        if (ids == null) return false;
        for (String id : ids) {
            JSONObject p = load(context, id);
            if (p != null && p.getString("packageName").equals(packageName)) return true;
        }
        return false;
    }

    static byte[] html(Context context, String id) throws IOException {
        return read(new File(root(context), id + "/index.html"));
    }

    static void save(Context context, JSONObject project, byte[] html, byte[] icon) throws Exception {
        File dir = new File(root(context), project.getString("id"));
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("cannot create project");
        write(new File(dir, "index.html"), html);
        write(new File(dir, "icon.png"), icon);
        write(new File(dir, "project.json"), project.toString().getBytes("UTF-8"));
    }

    static void delete(Context context, String id) throws Exception {
        JSONObject p = load(context, id);
        if (p == null) return;
        if (p.optInt("published") > 0) {
            Server.Response r = Server.send("DELETE", Server.BASE + "/p/" + id, Account.token(context), null,
                    "x-key", p.getString("key"));
            if (r.status != 200) throw new IOException("HTTP " + r.status);
        }
        File dir = new File(root(context), id);
        File[] files = dir.listFiles();
        if (files != null) for (File f : files) f.delete();
        dir.delete();
    }

    private static byte[] read(File file) throws IOException {
        FileInputStream in = new FileInputStream(file);
        try {
            return ApkPackager.readAll(in);
        } finally {
            in.close();
        }
    }

    private static void write(File file, byte[] data) throws IOException {
        File temp = new File(file.getPath() + ".tmp");
        FileOutputStream out = new FileOutputStream(temp);
        out.write(data);
        out.close();
        if (!temp.renameTo(file)) throw new IOException("cannot save " + file.getName());
    }
}
