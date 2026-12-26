package com.mtapk.builder;

import com.mtapk.core.ApkPackager;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

final class Server {
    static final String BASE = "https://mt-apk-updates.adhm60160.workers.dev";
    /** Websites the assistant builds: their own worker, so a site never touches app updates. */
    static final String SITES_BASE = "https://mt-apk-sites.adhm60160.workers.dev";
    /** The app's own version code, sent with every call: the server refuses a build older than its minimum. */
    static volatile int versionCode = 1;
    static volatile String versionName = "";

    static final class Response {
        final int status;
        final String body;

        Response(int status, String body) {
            this.status = status;
            this.body = body;
        }
    }

    /** headers is a flat list of name, value pairs. */
    static Response send(String method, String url, String token, byte[] body, String... headers) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(60000);
        try {
            c.setRequestMethod(method);
            c.setRequestProperty("x-app-version", String.valueOf(versionCode));
            if (!token.isEmpty()) c.setRequestProperty("authorization", "Bearer " + token);
            for (int i = 0; i < headers.length; i += 2) c.setRequestProperty(headers[i], headers[i + 1]);
            if (body != null) {
                c.setDoOutput(true);
                c.setFixedLengthStreamingMode(body.length);
                OutputStream out = c.getOutputStream();
                out.write(body);
                out.close();
            }
            int status = c.getResponseCode();
            InputStream in = status < 400 ? c.getInputStream() : c.getErrorStream();
            String text = in == null ? "" : new String(ApkPackager.readAll(in), "UTF-8");
            return new Response(status, text);
        } finally {
            c.disconnect();
        }
    }
}
