import com.mtapk.core.FileCipher;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.security.KeyStore;
import java.security.cert.X509Certificate;

/**
 * Run by build.sh: prints the SHA-256 of the certificate the build is signed with, and writes each
 * template the app carries as an encrypted .bin, so unpacking MT APK does not hand them over.
 */
public class EncryptTemplates {
    public static void main(String[] args) throws Exception {
        File keystore = new File(args[0]);
        char[] password = args[1].toCharArray();
        File out = new File(args[2]);
        KeyStore store = KeyStore.getInstance("PKCS12");
        FileInputStream in = new FileInputStream(keystore);
        try {
            store.load(in, password);
        } finally {
            in.close();
        }
        String alias = store.aliases().nextElement();
        X509Certificate certificate = (X509Certificate) store.getCertificate(alias);
        byte[] der = certificate.getEncoded();
        System.out.println(FileCipher.fingerprint(der));
        byte[] key = FileCipher.key(der, "mtapk-assets-1");
        for (int i = 3; i < args.length; i++) {
            File source = new File(args[i]);
            File target = new File(out, source.getName() + ".bin");
            FileOutputStream stream = new FileOutputStream(target);
            try {
                stream.write(FileCipher.encrypt(read(source), key));
            } finally {
                stream.close();
            }
            System.out.println("encrypted " + target.getName() + " " + target.length());
        }
    }

    private static byte[] read(File file) throws Exception {
        FileInputStream in = new FileInputStream(file);
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return out.toByteArray();
        } finally {
            in.close();
        }
    }
}
