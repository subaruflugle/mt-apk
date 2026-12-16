package com.mtapk.core;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** APK Signature Scheme v2 (RSA PKCS#1 v1.5, SHA-256). Enough for Android 7.0+. */
public final class ApkSignerV2 {
    private static final int ALGORITHM = 0x0103;

    public static byte[] sign(byte[] apk, PrivateKey key, X509Certificate cert)
            throws GeneralSecurityException, IOException {
        ByteBuffer b = ByteBuffer.wrap(apk).order(ByteOrder.LITTLE_ENDIAN);
        int eocd = apk.length - 22; // our packager never writes a zip comment
        if (b.getInt(eocd) != 0x06054b50) throw new IOException("bad zip");
        int cd = b.getInt(eocd + 16);
        byte[][] sections = {
                Arrays.copyOfRange(apk, 0, cd),
                Arrays.copyOfRange(apk, cd, eocd),
                Arrays.copyOfRange(apk, eocd, apk.length)
        };

        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        List<byte[]> chunks = new ArrayList<byte[]>();
        for (byte[] s : sections) {
            for (int off = 0; off < s.length; off += 1 << 20) {
                int len = Math.min(1 << 20, s.length - off);
                sha.update((byte) 0xa5);
                sha.update(le(len));
                sha.update(s, off, len);
                chunks.add(sha.digest());
            }
        }
        sha.update((byte) 0x5a);
        sha.update(le(chunks.size()));
        for (byte[] c : chunks) sha.update(c);
        byte[] digest = sha.digest();

        byte[] digests = prefixed(prefixed(cat(le(ALGORITHM), prefixed(digest))));
        byte[] certs = prefixed(prefixed(cert.getEncoded()));
        byte[] signedData = cat(digests, certs, le(0));
        Signature signature = Signature.getInstance("SHA256withRSA");
        signature.initSign(key);
        signature.update(signedData);
        byte[] signatures = prefixed(prefixed(cat(le(ALGORITHM), prefixed(signature.sign()))));
        byte[] signer = cat(prefixed(signedData), signatures, prefixed(cert.getPublicKey().getEncoded()));
        byte[] value = prefixed(prefixed(signer));

        long size = 8 + 4 + value.length + 8 + 16;
        byte[] block = cat(le64(size), le64(4 + value.length), le(0x7109871a), value, le64(size),
                "APK Sig Block 42".getBytes("US-ASCII"));

        byte[] end = sections[2].clone();
        ByteBuffer.wrap(end).order(ByteOrder.LITTLE_ENDIAN).putInt(16, cd + block.length);
        return cat(sections[0], block, sections[1], end);
    }

    private static byte[] le(int v) {
        return ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN).putInt(v).array();
    }

    private static byte[] le64(long v) {
        return ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN).putLong(v).array();
    }

    private static byte[] prefixed(byte[] data) throws IOException {
        return cat(le(data.length), data);
    }

    private static byte[] cat(byte[]... parts) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (byte[] p : parts) out.write(p);
        return out.toByteArray();
    }
}
