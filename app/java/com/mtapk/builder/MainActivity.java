package com.mtapk.builder;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.ProgressDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import com.mtapk.core.ApkPackager;
import com.mtapk.core.ApkSignerV2;
import com.mtapk.core.Spec;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    private static final int PICK_IMAGE = 1, PICK_HTML = 2, SAVE_APK = 3;
    private static final int BG = 0xff0e1a2e, CARD = 0xff182843, ACCENT = 0xffc0392b;
    private static final String[][] PERMISSIONS = {
            {"الإنترنت", "android.permission.INTERNET"},
            {"حالة الشبكة", "android.permission.ACCESS_NETWORK_STATE"},
            {"الكاميرا", "android.permission.CAMERA"},
            {"الميكروفون", "android.permission.RECORD_AUDIO,android.permission.MODIFY_AUDIO_SETTINGS"},
            {"الموقع الجغرافي", "android.permission.ACCESS_FINE_LOCATION,android.permission.ACCESS_COARSE_LOCATION"},
            {"التخزين (أندرويد 9 وأقدم)", "android.permission.WRITE_EXTERNAL_STORAGE"},
            {"الاهتزاز", "android.permission.VIBRATE"},
    };

    private boolean htmlMode, onForm, building;
    private EditText name, pkg, versionName, versionCode, url;
    private final List<CheckBox> boxes = new ArrayList<CheckBox>();
    private CropView crop;
    private TextView htmlLabel;
    private byte[] html, apk;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        showHome();
        Updater.check(this);
    }

    // ---------- screens ----------

    private void showHome() {
        onForm = false;
        LinearLayout page = page();
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.logo);
        logo.setClipToOutline(true);
        logo.setBackground(shape(CARD, 28));
        page.addView(logo, size(dp(140), dp(140), 24));
        page.addView(text(getString(R.string.app_name), 28, Gravity.CENTER));
        page.addView(text("اصنع تطبيقك من موقع أو ملف HTML", 15, Gravity.CENTER));
        page.addView(button("🌐  تحويل موقع إلى تطبيق", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showForm(false);
            }
        }));
        page.addView(button("📄  تحويل HTML إلى تطبيق", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showForm(true);
            }
        }));
    }

    private void showForm(boolean fromHtml) {
        htmlMode = fromHtml;
        onForm = true;
        html = null;
        boxes.clear();
        url = null;
        LinearLayout page = page();
        page.addView(text(htmlMode ? "تحويل HTML إلى تطبيق" : "تحويل موقع إلى تطبيق", 22, Gravity.CENTER));

        // Field order follows the two flows as requested.
        name = field(page, "اسم التطبيق", "تطبيقي", InputType.TYPE_CLASS_TEXT);
        if (htmlMode) {
            packageAndVersion(page);
            page.addView(button("اختيار ملف HTML", new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    pick("*/*", PICK_HTML);
                }
            }));
            htmlLabel = text("لم يتم اختيار ملف", 13, Gravity.CENTER);
            page.addView(htmlLabel);
            permissions(page);
        } else {
            permissions(page);
            url = field(page, "رابط الموقع", "https://example.com", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
            url.setTextDirection(View.TEXT_DIRECTION_LTR);
            packageAndVersion(page);
        }
        iconSection(page);
        page.addView(button("🔨  إنشاء التطبيق", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                build();
            }
        }));
    }

    private void packageAndVersion(LinearLayout page) {
        pkg = field(page, "اسم الحزمة (Package name)", "com.example.app", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        pkg.setTextDirection(View.TEXT_DIRECTION_LTR);
        versionName = field(page, "الإصدار", "1.0", InputType.TYPE_CLASS_TEXT);
        versionName.setText("1.0");
        versionCode = field(page, "كود الإصدار (زوّده مع كل تحديث)", "1", InputType.TYPE_CLASS_NUMBER);
        versionCode.setText("1");
    }

    private void permissions(LinearLayout page) {
        page.addView(text("صلاحيات التطبيق", 18, Gravity.START));
        for (String[] p : PERMISSIONS) {
            CheckBox box = new CheckBox(this);
            box.setText(p[0]);
            box.setTextColor(Color.WHITE);
            box.setTag(p[1]);
            if (p[1].endsWith(".INTERNET")) {
                box.setChecked(true);
                box.setEnabled(htmlMode); // a website cannot load without it
            }
            boxes.add(box);
            page.addView(box);
        }
    }

    private void iconSection(LinearLayout page) {
        page.addView(text("صورة التطبيق", 18, Gravity.START));
        crop = new CropView(this);
        page.addView(crop, size(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, 8));
        page.addView(text("اسحب لتحريك الصورة، وقرّب بإصبعين للتكبير", 13, Gravity.CENTER));
        RadioGroup shapes = new RadioGroup(this);
        shapes.setOrientation(LinearLayout.HORIZONTAL);
        shapes.setGravity(Gravity.CENTER);
        final RadioButton square = radio("مربعة");
        square.setId(View.generateViewId());
        RadioButton round = radio("دائرية");
        round.setId(View.generateViewId());
        shapes.addView(square);
        shapes.addView(round);
        shapes.check(square.getId());
        shapes.setOnCheckedChangeListener(new RadioGroup.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(RadioGroup group, int id) {
                crop.setCircle(id != square.getId());
            }
        });
        page.addView(shapes);
        page.addView(button("اختيار صورة", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pick("image/*", PICK_IMAGE);
            }
        }));
    }

    @Override
    public void onBackPressed() {
        if (onForm) showHome();
        else super.onBackPressed();
    }

    // ---------- files ----------

    private void pick(String type, int request) {
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).setType(type).addCategory(Intent.CATEGORY_OPENABLE);
        try {
            startActivityForResult(i, request);
        } catch (Exception e) {
            toast("لا يوجد تطبيق لاختيار الملفات");
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try {
            if (request == PICK_IMAGE) {
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inJustDecodeBounds = true;
                decode(uri, o);
                o.inSampleSize = 1;
                while (Math.max(o.outWidth, o.outHeight) / o.inSampleSize > 2048) o.inSampleSize *= 2;
                o.inJustDecodeBounds = false;
                Bitmap b = decode(uri, o);
                if (b == null) toast("تعذر قراءة الصورة");
                else crop.setBitmap(b);
            } else if (request == PICK_HTML) {
                InputStream in = getContentResolver().openInputStream(uri);
                byte[] bytes = ApkPackager.readAll(in);
                in.close();
                String file = fileName(uri);
                if (!file.toLowerCase().endsWith(".html") && !file.toLowerCase().endsWith(".htm")) {
                    toast("اختر ملف ينتهي بـ .html");
                    return;
                }
                html = bytes;
                htmlLabel.setText(file);
            } else if (request == SAVE_APK && apk != null) {
                OutputStream out = getContentResolver().openOutputStream(uri);
                out.write(apk);
                out.close();
                toast("تم الحفظ");
                showResult();
            }
        } catch (Exception e) {
            toast("خطأ: " + e.getMessage());
        }
    }

    private Bitmap decode(Uri uri, BitmapFactory.Options o) throws IOException {
        InputStream in = getContentResolver().openInputStream(uri);
        Bitmap b = BitmapFactory.decodeStream(in, null, o);
        in.close();
        return b;
    }

    private String fileName(Uri uri) {
        Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
        try {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } finally {
            if (c != null) c.close();
        }
        return String.valueOf(uri.getLastPathSegment());
    }

    // ---------- build / install ----------

    private void build() {
        if (building) return;
        final Spec spec = new Spec();
        spec.appName = value(name);
        spec.packageName = value(pkg);
        spec.versionName = value(versionName);
        try {
            spec.versionCode = Integer.parseInt(value(versionCode));
        } catch (NumberFormatException e) {
            spec.versionCode = 0;
        }
        for (CheckBox b : boxes) {
            if (b.isChecked()) for (String p : ((String) b.getTag()).split(",")) spec.permissions.add(p);
        }
        if (htmlMode) {
            if (html == null) {
                toast("اختر ملف HTML");
                return;
            }
            spec.html = html;
        } else {
            String u = value(url);
            spec.url = u.isEmpty() || u.contains("://") ? u : "https://" + u;
        }
        if (crop.hasBitmap()) {
            ByteArrayOutputStream png = new ByteArrayOutputStream();
            crop.export(432).compress(Bitmap.CompressFormat.PNG, 100, png);
            spec.iconPng = png.toByteArray();
        }
        String error = spec.validate();
        if (error == null && spec.packageName.equals(getPackageName())) error = "اسم الحزمة ده خاص بالتطبيق نفسه";
        if (error != null) {
            toast(error);
            return;
        }
        building = true;
        final ProgressDialog progress = ProgressDialog.show(this, null, "جاري إنشاء التطبيق…", true, false);
        new Thread(new Runnable() {
            @Override
            public void run() {
                String failure = null;
                try {
                    InputStream in = getAssets().open("template.apk");
                    byte[] template = ApkPackager.readAll(in);
                    in.close();
                    Keys keys = Keys.load(MainActivity.this);
                    apk = ApkSignerV2.sign(ApkPackager.build(template, spec), keys.key, keys.cert);
                } catch (Exception e) {
                    failure = String.valueOf(e.getMessage());
                }
                final String message = failure;
                final String fileName = spec.appName.trim().replaceAll("[\\\\/:*?\"<>|]", "_") + "-" + spec.versionName.trim() + ".apk";
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        building = false;
                        if (isFinishing() || isDestroyed()) return;
                        progress.dismiss();
                        apkName = fileName;
                        if (message != null) toast("فشل الإنشاء: " + message);
                        else showResult();
                    }
                });
            }
        }).start();
    }

    private String apkName;

    private void showResult() {
        new AlertDialog.Builder(this)
                .setTitle("التطبيق جاهز ✅")
                .setMessage(apkName)
                .setPositiveButton("تثبيت", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int w) {
                        install();
                    }
                })
                .setNeutralButton("حفظ APK", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int w) {
                        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                                .addCategory(Intent.CATEGORY_OPENABLE)
                                .setType("application/vnd.android.package-archive")
                                .putExtra(Intent.EXTRA_TITLE, apkName);
                        startActivityForResult(i, SAVE_APK);
                    }
                })
                .setNegativeButton("إغلاق", null)
                .show();
    }

    private void install() {
        try {
            Installer.install(this, apk);
        } catch (Exception e) {
            toast("فشل التثبيت: " + e.getMessage());
        }
    }

    // ---------- small view helpers ----------

    private LinearLayout page() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(BG);
        scroll.setFitsSystemWindows(true);
        scroll.setFillViewport(true);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        page.setPadding(dp(20), dp(20), dp(20), dp(32));
        scroll.addView(page);
        setContentView(scroll);
        return page;
    }

    private TextView text(String value, int sp, int gravity) {
        TextView t = new TextView(this);
        t.setText(value);
        t.setTextSize(sp);
        t.setTextColor(Color.WHITE);
        t.setGravity(gravity);
        t.setPadding(0, dp(8), 0, dp(8));
        return t;
    }

    private EditText field(LinearLayout page, String label, String hint, int type) {
        page.addView(text(label, 14, Gravity.START));
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setInputType(type);
        e.setTextColor(Color.WHITE);
        e.setHintTextColor(0xff8290a8);
        e.setBackground(shape(CARD, 12));
        e.setPadding(dp(14), dp(12), dp(14), dp(12));
        page.addView(e);
        return e;
    }

    private Button button(String label, View.OnClickListener action) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(16);
        b.setTextColor(Color.WHITE);
        b.setBackground(shape(ACCENT, 14));
        b.setOnClickListener(action);
        b.setLayoutParams(size(ViewGroup.LayoutParams.MATCH_PARENT, dp(54), 16));
        return b;
    }

    private RadioButton radio(String label) {
        RadioButton r = new RadioButton(this);
        r.setText(label);
        r.setTextColor(Color.WHITE);
        r.setPadding(dp(6), 0, dp(20), 0);
        return r;
    }

    private LinearLayout.LayoutParams size(int w, int h, int topDp) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h);
        p.topMargin = dp(topDp);
        p.gravity = Gravity.CENTER_HORIZONTAL;
        return p;
    }

    private GradientDrawable shape(int color, int radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radiusDp));
        return d;
    }

    private String value(EditText e) {
        return e.getText().toString().trim();
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private void toast(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }
}
