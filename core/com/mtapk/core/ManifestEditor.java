package com.mtapk.core;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/** Rewrites the template's compiled (binary XML) AndroidManifest. */
final class ManifestEditor {
    static final String PKG = "com.mtapk.template";
    static final String LABEL = "__MT_APP_NAME__";
    static final String VERSION = "__MT_VERSION__";
    private static final int STRING_POOL = 0x0001, START_ELEMENT = 0x0102, END_ELEMENT = 0x0103;
    private static final int ATTR_NAME = 0x01010003, ATTR_VERSION_CODE = 0x0101021b;

    static byte[] edit(byte[] xml, Spec spec, Set<String> keptPermissions) throws IOException {
        ByteBuffer in = ByteBuffer.wrap(xml).order(ByteOrder.LITTLE_ENDIAN);
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        List<String> strings = null;
        int[] resIds = new int[0];
        boolean skipping = false;
        int replaced = 0;
        for (int pos = 8; pos < xml.length; ) {
            int type = in.getShort(pos) & 0xffff;
            int header = in.getShort(pos + 2) & 0xffff;
            int size = in.getInt(pos + 4);
            byte[] chunk = new byte[size];
            System.arraycopy(xml, pos, chunk, 0, size);
            ByteBuffer c = ByteBuffer.wrap(chunk).order(ByteOrder.LITTLE_ENDIAN);
            if (type == STRING_POOL) {
                strings = readPool(c);
                List<String> out = new ArrayList<String>(strings);
                for (int i = 0; i < out.size(); i++) {
                    String s = out.get(i);
                    if (s.equals(PKG)) { out.set(i, spec.packageName); replaced |= 1; }
                    else if (s.equals(LABEL)) { out.set(i, spec.appName.trim()); replaced |= 2; }
                    else if (s.equals(VERSION)) { out.set(i, spec.versionName.trim()); replaced |= 4; }
                }
                chunk = writePool(out);
            } else if (type == 0x0180) {
                resIds = new int[(size - header) / 4];
                for (int i = 0; i < resIds.length; i++) resIds[i] = c.getInt(header + i * 4);
            } else if (type == START_ELEMENT) {
                String element = strings.get(c.getInt(header + 4));
                int attrStart = header + (c.getShort(header + 8) & 0xffff);
                int attrSize = c.getShort(header + 10) & 0xffff;
                int count = c.getShort(header + 12) & 0xffff;
                for (int i = 0; i < count; i++) {
                    int a = attrStart + i * attrSize;
                    int name = c.getInt(a + 4);
                    int id = name < resIds.length ? resIds[name] : 0;
                    if (id == ATTR_VERSION_CODE) c.putInt(a + 16, spec.versionCode);
                    if (id == ATTR_NAME && element.equals("uses-permission")
                            && !keptPermissions.contains(strings.get(c.getInt(a + 8)))) skipping = true;
                }
            }
            if (!skipping) body.write(chunk);
            if (skipping && type == END_ELEMENT) skipping = false;
            pos += size;
        }
        if (replaced != 7) throw new IOException("template manifest is missing placeholders");
        ByteBuffer out = ByteBuffer.allocate(8 + body.size()).order(ByteOrder.LITTLE_ENDIAN);
        out.putShort((short) 0x0003).putShort((short) 8).putInt(8 + body.size()).put(body.toByteArray());
        return out.array();
    }

    private static List<String> readPool(ByteBuffer c) {
        int count = c.getInt(8);
        boolean utf8 = (c.getInt(16) & 0x100) != 0;
        int start = c.getInt(20);
        List<String> list = new ArrayList<String>(count);
        for (int i = 0; i < count; i++) {
            int p = start + c.getInt(28 + i * 4);
            if (utf8) {
                p += (c.get(p) & 0x80) != 0 ? 2 : 1;
                int len = c.get(p++) & 0xff;
                if ((len & 0x80) != 0) len = ((len & 0x7f) << 8) | (c.get(p++) & 0xff);
                list.add(new String(c.array(), p, len, StandardCharsets.UTF_8));
            } else {
                int len = c.getShort(p) & 0xffff;
                p += 2;
                if ((len & 0x8000) != 0) { len = ((len & 0x7fff) << 16) | (c.getShort(p) & 0xffff); p += 2; }
                list.add(new String(c.array(), p, len * 2, StandardCharsets.UTF_16LE));
            }
        }
        return list;
    }

    /** Always written as UTF-16, which every Android version accepts. */
    private static byte[] writePool(List<String> list) throws IOException {
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        int[] offsets = new int[list.size()];
        for (int i = 0; i < list.size(); i++) {
            offsets[i] = data.size();
            String s = list.get(i);
            if (s.length() > 0x7fff) throw new IOException("string too long");
            data.write(s.length() & 0xff);
            data.write(s.length() >> 8);
            data.write(s.getBytes(StandardCharsets.UTF_16LE));
            data.write(0);
            data.write(0);
        }
        while (data.size() % 4 != 0) data.write(0);
        int start = 28 + list.size() * 4;
        ByteBuffer out = ByteBuffer.allocate(start + data.size()).order(ByteOrder.LITTLE_ENDIAN);
        out.putShort((short) STRING_POOL).putShort((short) 28).putInt(start + data.size());
        out.putInt(list.size()).putInt(0).putInt(0).putInt(start).putInt(0);
        for (int o : offsets) out.putInt(o);
        out.put(data.toByteArray());
        return out.array();
    }
}
