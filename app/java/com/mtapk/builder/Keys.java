package com.mtapk.builder;

import android.content.Context;

import com.mtapk.core.SelfSigned;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.Certificate;
import java.security.cert.X509Certificate;

/** One signing key per installation, so rebuilt apps install as updates. */
final class Keys {
    private static final char[] PASSWORD = "mtapk".toCharArray(); // the file is in app-private storage
    final PrivateKey key;
    final X509Certificate cert;

    private Keys(PrivateKey key, X509Certificate cert) {
        this.key = key;
        this.cert = cert;
    }

    static synchronized Keys load(Context context) throws Exception {
        File file = new File(context.getFilesDir(), "signing.p12");
        KeyStore store = KeyStore.getInstance("PKCS12");
        if (file.exists()) {
            FileInputStream in = new FileInputStream(file);
            store.load(in, PASSWORD);
            in.close();
        } else {
            KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
            g.initialize(2048);
            KeyPair pair = g.generateKeyPair();
            store.load(null, null);
            store.setKeyEntry("k", pair.getPrivate(), PASSWORD, new Certificate[]{SelfSigned.create(pair)});
            File temp = new File(context.getFilesDir(), "signing.tmp");
            FileOutputStream out = new FileOutputStream(temp);
            store.store(out, PASSWORD);
            out.close();
            if (!temp.renameTo(file)) throw new java.io.IOException("cannot save key");
        }
        return new Keys((PrivateKey) store.getKey("k", PASSWORD), (X509Certificate) store.getCertificate("k"));
    }
}
