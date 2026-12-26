package com.mtapk.core;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Encrypts the app's HTML so the APK does not carry it as a readable file. The key comes from the
 * certificate the app is signed with, so it is not stored in the APK either; the template's
 * Protected class derives the same key from the installed app's own signature.
 */
public final class FileCipher {
    /** Mixed into the key; the template has the same string. */
    private static final byte[] SALT = "mtapk-file-1".getBytes(StandardCharsets.UTF_8);

    public static byte[] key(byte[] certificate) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        digest.update(certificate);
        digest.update(SALT);
        return digest.digest();
    }

    /** SHA-256 of the certificate as upper case hex: the template compares its own to this. */
    public static String fingerprint(byte[] certificate) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(certificate);
        StringBuilder hex = new StringBuilder();
        for (byte b : digest) hex.append(String.format(java.util.Locale.ROOT, "%02X", b));
        return hex.toString();
    }

    /** The stored form: a 12 byte IV, then the file encrypted and authenticated (AES-256-GCM). */
    public static byte[] encrypt(byte[] data, byte[] key) throws Exception {
        byte[] iv = new byte[12];
        new SecureRandom().nextBytes(iv);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
        byte[] sealed = cipher.doFinal(data);
        byte[] out = new byte[iv.length + sealed.length];
        System.arraycopy(iv, 0, out, 0, iv.length);
        System.arraycopy(sealed, 0, out, iv.length, sealed.length);
        return out;
    }
}
