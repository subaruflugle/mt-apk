package com.mtapk.builder;

import android.content.Context;
import android.util.Base64;

import com.mtapk.core.ApkPackager;
import com.mtapk.core.SelfSigned;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.Certificate;
import java.security.cert.X509Certificate;

/** One signing key per account, kept on the server so rebuilt apps install as updates on any device. */
final class Keys {
    private static final char[] PASSWORD = "mtapk".toCharArray(); // access is controlled by the account
    final PrivateKey key;
    final X509Certificate cert;

    private Keys(PrivateKey key, X509Certificate cert) {
        this.key = key;
        this.cert = cert;
    }

    static synchronized Keys load(Context context) throws Exception {
        String user = Account.username(context);
        File file = new File(context.getFilesDir(), "signing-" + user + ".p12");
        File legacy = new File(context.getFilesDir(), "signing.p12"); // from before accounts
        if (!file.exists()) {
            String stored = request(context, "GET", null);
            if (stored == null) {
                byte[] mine = legacy.exists() ? read(legacy) : generate();
                stored = request(context, "PUT", new JSONObject().put("key", Base64.encodeToString(mine, Base64.NO_WRAP)));
                if (stored == null) throw new IOException("key was not saved");
                legacy.delete();
            }
            File temp = new File(context.getFilesDir(), "signing.tmp");
            FileOutputStream out = new FileOutputStream(temp);
            out.write(Base64.decode(stored, Base64.DEFAULT));
            out.close();
            if (!temp.renameTo(file)) throw new IOException("cannot save key");
        }
        KeyStore store = KeyStore.getInstance("PKCS12");
        store.load(new ByteArrayInputStream(read(file)), PASSWORD);
        return new Keys((PrivateKey) store.getKey("k", PASSWORD), (X509Certificate) store.getCertificate("k"));
    }

    private static String request(Context context, String method, JSONObject body) throws Exception {
        Server.Response r = Server.send(method, Server.BASE + "/sync/key", Account.token(context),
                body == null ? null : body.toString().getBytes("UTF-8"), "content-type", "application/json");
        if (r.status != 200) throw new IOException("HTTP " + r.status);
        JSONObject o = new JSONObject(r.body);
        return o.isNull("key") ? null : o.getString("key");
    }

    private static byte[] generate() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(2048);
        KeyPair pair = g.generateKeyPair();
        KeyStore store = KeyStore.getInstance("PKCS12");
        store.load(null, null);
        store.setKeyEntry("k", pair.getPrivate(), PASSWORD, new Certificate[]{SelfSigned.create(pair)});
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        store.store(out, PASSWORD);
        return out.toByteArray();
    }

    private static byte[] read(File file) throws IOException {
        FileInputStream in = new FileInputStream(file);
        try {
            return ApkPackager.readAll(in);
        } finally {
            in.close();
        }
    }
}
