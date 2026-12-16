package com.mtapk.builder;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.View;

/** Drag to move the picture, pinch to zoom; square or circle frame. */
public class CropView extends View {
    private Bitmap bitmap;
    private boolean circle;
    private float zoom = 1, dx, dy, lastX, lastY; // dx/dy are fractions of the frame
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final ScaleGestureDetector pinch;

    public CropView(Context context) {
        super(context);
        pinch = new ScaleGestureDetector(context, new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override
            public boolean onScale(ScaleGestureDetector d) {
                setZoom(zoom * d.getScaleFactor());
                return true;
            }
        });
    }

    void setBitmap(Bitmap b) {
        bitmap = b;
        zoom = 1;
        dx = dy = 0;
        invalidate();
    }

    void setCircle(boolean value) {
        circle = value;
        invalidate();
    }

    boolean hasBitmap() {
        return bitmap != null;
    }

    void setZoom(float z) {
        zoom = Math.max(1, Math.min(6, z));
        clamp();
        invalidate();
    }

    private void clamp() {
        if (bitmap == null) return;
        float min = Math.min(bitmap.getWidth(), bitmap.getHeight());
        float mx = (bitmap.getWidth() / min * zoom - 1) / 2;
        float my = (bitmap.getHeight() / min * zoom - 1) / 2;
        dx = Math.max(-mx, Math.min(mx, dx));
        dy = Math.max(-my, Math.min(my, dy));
    }

    private Matrix matrix(float size) {
        float scale = size / Math.min(bitmap.getWidth(), bitmap.getHeight()) * zoom;
        Matrix m = new Matrix();
        m.postTranslate(-bitmap.getWidth() / 2f, -bitmap.getHeight() / 2f);
        m.postScale(scale, scale);
        m.postTranslate(size / 2 + dx * size, size / 2 + dy * size);
        return m;
    }

    private void render(Canvas canvas, float size) {
        canvas.save();
        Path clip = new Path();
        if (circle) clip.addCircle(size / 2, size / 2, size / 2, Path.Direction.CW);
        else clip.addRect(new RectF(0, 0, size, size), Path.Direction.CW);
        canvas.clipPath(clip);
        canvas.drawBitmap(bitmap, matrix(size), paint);
        canvas.restore();
    }

    Bitmap export(int size) {
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        render(new Canvas(out), size);
        return out;
    }

    @Override
    protected void onDraw(Canvas canvas) {
        if (bitmap != null) render(canvas, getWidth());
        else canvas.drawColor(Color.rgb(30, 45, 70));
    }

    @Override
    protected void onMeasure(int w, int h) {
        int side = Math.min(MeasureSpec.getSize(w), (int) (260 * getResources().getDisplayMetrics().density));
        setMeasuredDimension(side, side);
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (bitmap == null) return false;
        getParent().requestDisallowInterceptTouchEvent(true);
        pinch.onTouchEvent(e);
        if (e.getActionMasked() == MotionEvent.ACTION_MOVE && !pinch.isInProgress() && e.getPointerCount() == 1) {
            dx += (e.getX() - lastX) / getWidth();
            dy += (e.getY() - lastY) / getWidth();
            clamp();
            invalidate();
        }
        // after a pinch, ignore the jump when one finger lifts
        int skip = e.getActionMasked() == MotionEvent.ACTION_POINTER_UP && e.getActionIndex() == 0 ? 1 : 0;
        if (skip < e.getPointerCount()) {
            lastX = e.getX(skip);
            lastY = e.getY(skip);
        }
        return true;
    }
}
