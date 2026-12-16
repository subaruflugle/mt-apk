package com.mtapk.core;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigInteger;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;

/** Minimal self-signed X.509 certificate, so no crypto library is needed. */
public final class SelfSigned {
    public static X509Certificate create(KeyPair pair) throws GeneralSecurityException, IOException {
        byte[] algorithm = der(0x30, der(0x06, new byte[]{0x2a, (byte) 0x86, 0x48, (byte) 0x86, (byte) 0xf7, 0x0d, 1, 1, 0x0b}), der(0x05));
        byte[] name = der(0x30, der(0x31, der(0x30, der(0x06, new byte[]{0x55, 0x04, 0x03}), der(0x0c, "MT APK".getBytes("UTF-8")))));
        byte[] validity = der(0x30, der(0x17, "240101000000Z".getBytes("US-ASCII")), der(0x18, "20750101000000Z".getBytes("US-ASCII")));
        byte[] serial = der(0x02, BigInteger.valueOf(System.currentTimeMillis()).toByteArray());
        byte[] tbs = der(0x30, serial, algorithm, name, validity, name, pair.getPublic().getEncoded());
        Signature s = Signature.getInstance("SHA256withRSA");
        s.initSign(pair.getPrivate());
        s.update(tbs);
        byte[] cert = der(0x30, tbs, algorithm, der(0x03, new byte[]{0}, s.sign()));
        return (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(cert));
    }

    private static byte[] der(int tag, byte[]... parts) throws IOException {
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        for (byte[] p : parts) body.write(p);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(tag);
        int n = body.size();
        if (n < 128) out.write(n);
        else if (n < 256) { out.write(0x81); out.write(n); }
        else { out.write(0x82); out.write(n >> 8); out.write(n & 0xff); }
        body.writeTo(out);
        return out.toByteArray();
    }
}
