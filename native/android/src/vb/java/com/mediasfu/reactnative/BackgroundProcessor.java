package com.mediasfu.reactnative;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.util.Log;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.segmentation.Segmentation;
import com.google.mlkit.vision.segmentation.SegmentationMask;
import com.google.mlkit.vision.segmentation.Segmenter;
import com.google.mlkit.vision.segmentation.selfie.SelfieSegmenterOptions;
import com.oney.WebRTCModule.videoEffects.VideoFrameProcessor;

import org.webrtc.JavaI420Buffer;
import org.webrtc.SurfaceTextureHelper;
import org.webrtc.VideoFrame;

import java.nio.ByteBuffer;
import java.nio.FloatBuffer;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Blur or image background for the camera track.
 *
 * <p>Per frame, on the capture thread: the frame is read as I420; a small upright copy (256 px on the long side) goes
 * to ML Kit selfie segmentation on a worker thread when the worker is free; the newest person mask is smoothed over
 * time, turned to the buffer's orientation, scaled up with bilinear filtering (which feathers the edge) and used to
 * blend the frame over the background in YUV. The blurred background is the frame scaled down, box-blurred and scaled
 * back up, so it costs about the same at any blur strength. The frame keeps its rotation and timestamp.</p>
 *
 * <p>Until the first mask arrives (about 100 ms) frames pass through unchanged. If anything fails, the frame passes
 * through rather than freezing the camera.</p>
 */
final class BackgroundProcessor implements VideoFrameProcessor {
    private static final String TAG = "MediasfuBackground";
    private static final int SEGMENT_LONG_SIDE = 256;

    // One segmenter and worker for the process: only one camera track is processed at a time.
    private static Segmenter segmenter;
    private static final ExecutorService worker = Executors.newSingleThreadExecutor(runnable -> {
        Thread thread = new Thread(runnable, "mediasfu-segmenter");
        thread.setPriority(Thread.NORM_PRIORITY);
        return thread;
    });

    private static synchronized Segmenter segmenter() {
        if (segmenter == null) {
            segmenter = Segmentation.getClient(new SelfieSegmenterOptions.Builder()
                    .setDetectorMode(SelfieSegmenterOptions.STREAM_MODE)
                    .build());
        }
        return segmenter;
    }

    /** A person mask in upright orientation, 0..1 per pixel. */
    private static final class Mask {
        final float[] values;
        final int width;
        final int height;
        final int rotation;
        final long version;

        Mask(float[] values, int width, int height, int rotation, long version) {
            this.values = values;
            this.width = width;
            this.height = height;
            this.rotation = rotation;
            this.version = version;
        }
    }

    private final AtomicBoolean busy = new AtomicBoolean(false);
    private volatile Mask latest;
    private float[] smoothed;
    private long maskVersion;

    // Full-resolution alpha for the latest mask, in buffer orientation.
    private byte[] alpha;
    private long alphaVersion = -1;
    private int alphaW;
    private int alphaH;
    private float alphaConfidence = -1f;

    // Background image converted for the current frame shape.
    private byte[] imageY;
    private byte[] imageU;
    private byte[] imageV;
    private long imageVersion = -1;
    private int imageW;
    private int imageH;
    private int imageRotation = -1;

    // Scratch planes.
    private byte[] srcY;
    private byte[] srcU;
    private byte[] srcV;
    private byte[] bgY;
    private byte[] bgU;
    private byte[] bgV;

    private int errorCount;

    @Override
    public VideoFrame process(VideoFrame frame, SurfaceTextureHelper textureHelper) {
        BackgroundSettings.Snapshot settings = BackgroundSettings.snapshot();
        if (settings.mode == BackgroundSettings.MODE_NONE
                || (settings.mode == BackgroundSettings.MODE_IMAGE && settings.image == null)) {
            return null; // pass through
        }
        VideoFrame.I420Buffer i420 = null;
        try {
            VideoFrame.Buffer buffer = frame.getBuffer();
            i420 = buffer.toI420();
            if (i420 == null) {
                return null;
            }
            int rotation = ((frame.getRotation() % 360) + 360) % 360;
            requestSegmentation(i420, rotation);

            Mask mask = latest;
            if (mask == null || mask.rotation != rotation) {
                return null;
            }
            VideoFrame.I420Buffer out = composite(i420, mask, settings, rotation);
            if (out == null) {
                return null;
            }
            return new VideoFrame(out, frame.getRotation(), frame.getTimestampNs());
        } catch (Throwable error) {
            if (errorCount++ < 5) {
                Log.e(TAG, "Background effect failed; passing the frame through", error);
            }
            return null;
        } finally {
            if (i420 != null) {
                i420.release();
            }
        }
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Segmentation

    private void requestSegmentation(VideoFrame.I420Buffer i420, int rotation) {
        if (!busy.compareAndSet(false, true)) {
            return;
        }
        final Bitmap upright;
        try {
            int w = i420.getWidth();
            int h = i420.getHeight();
            int sw;
            int sh;
            if (w >= h) {
                sw = SEGMENT_LONG_SIDE;
                sh = Math.max(2, Math.round(SEGMENT_LONG_SIDE * (float) h / w) & ~1);
            } else {
                sh = SEGMENT_LONG_SIDE;
                sw = Math.max(2, Math.round(SEGMENT_LONG_SIDE * (float) w / h) & ~1);
            }
            VideoFrame.Buffer scaled = i420.cropAndScale(0, 0, w, h, sw, sh);
            VideoFrame.I420Buffer small = scaled.toI420();
            scaled.release();
            try {
                upright = toUprightBitmap(small, rotation);
            } finally {
                small.release();
            }
        } catch (Throwable error) {
            busy.set(false);
            throw error;
        }
        worker.execute(() -> {
            try {
                SegmentationMask result = Tasks.await(segmenter().process(InputImage.fromBitmap(upright, 0)));
                publishMask(result, rotation);
            } catch (Throwable error) {
                if (errorCount++ < 5) {
                    Log.w(TAG, "Segmentation failed", error);
                }
            } finally {
                upright.recycle();
                busy.set(false);
            }
        });
    }

    private void publishMask(SegmentationMask result, int rotation) {
        int mw = result.getWidth();
        int mh = result.getHeight();
        ByteBuffer raw = result.getBuffer();
        raw.rewind();
        FloatBuffer floats = raw.asFloatBuffer();
        int count = mw * mh;
        float[] values = new float[count];
        floats.get(values, 0, Math.min(count, floats.remaining()));

        // Temporal smoothing cuts edge flicker; reset when the shape changes.
        float[] previous = smoothed;
        Mask last = latest;
        if (previous != null && previous.length == count && last != null && last.rotation == rotation) {
            for (int i = 0; i < count; i++) {
                values[i] = values[i] * 0.7f + previous[i] * 0.3f;
            }
        }
        smoothed = values;
        latest = new Mask(values, mw, mh, rotation, ++maskVersion);
    }

    /** Converts a small I420 buffer to an upright ARGB bitmap (buffer rotated clockwise by {@code rotation}). */
    private static Bitmap toUprightBitmap(VideoFrame.I420Buffer buffer, int rotation) {
        int bw = buffer.getWidth();
        int bh = buffer.getHeight();
        boolean swap = rotation == 90 || rotation == 270;
        int uw = swap ? bh : bw;
        int uh = swap ? bw : bh;
        ByteBuffer y = buffer.getDataY();
        ByteBuffer u = buffer.getDataU();
        ByteBuffer v = buffer.getDataV();
        int sy = buffer.getStrideY();
        int su = buffer.getStrideU();
        int sv = buffer.getStrideV();
        int[] pixels = new int[uw * uh];
        for (int uy = 0; uy < uh; uy++) {
            for (int ux = 0; ux < uw; ux++) {
                int bx;
                int by;
                switch (rotation) {
                    case 90: bx = uy; by = bh - 1 - ux; break;
                    case 180: bx = bw - 1 - ux; by = bh - 1 - uy; break;
                    case 270: bx = bw - 1 - uy; by = ux; break;
                    default: bx = ux; by = uy; break;
                }
                int yy = (y.get(by * sy + bx) & 0xFF) - 16;
                int uu = (u.get((by >> 1) * su + (bx >> 1)) & 0xFF) - 128;
                int vv = (v.get((by >> 1) * sv + (bx >> 1)) & 0xFF) - 128;
                int c = 298 * (yy < 0 ? 0 : yy);
                int r = clamp((c + 409 * vv + 128) >> 8);
                int g = clamp((c - 100 * uu - 208 * vv + 128) >> 8);
                int b = clamp((c + 516 * uu + 128) >> 8);
                pixels[uy * uw + ux] = 0xFF000000 | (r << 16) | (g << 8) | b;
            }
        }
        return Bitmap.createBitmap(pixels, uw, uh, Bitmap.Config.ARGB_8888);
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Compositing

    private VideoFrame.I420Buffer composite(VideoFrame.I420Buffer src, Mask mask,
                                            BackgroundSettings.Snapshot settings, int rotation) {
        int w = src.getWidth();
        int h = src.getHeight();
        int cw = (w + 1) / 2;
        int ch = (h + 1) / 2;

        if (!ensureAlpha(mask, w, h, rotation, settings.confidence)) {
            return null;
        }

        srcY = readPlane(src.getDataY(), src.getStrideY(), w, h, srcY);
        srcU = readPlane(src.getDataU(), src.getStrideU(), cw, ch, srcU);
        srcV = readPlane(src.getDataV(), src.getStrideV(), cw, ch, srcV);

        byte[] backY;
        byte[] backU;
        byte[] backV;
        if (settings.mode == BackgroundSettings.MODE_IMAGE) {
            if (!ensureImage(settings, w, h, rotation)) {
                return null;
            }
            backY = imageY;
            backU = imageU;
            backV = imageV;
        } else {
            blurBackground(src, w, h, settings.blurRadius);
            backY = bgY;
            backU = bgU;
            backV = bgV;
        }

        JavaI420Buffer out = JavaI420Buffer.allocate(w, h);
        byte[] a = alpha;

        byte[] outY = new byte[w * h];
        for (int i = 0, n = w * h; i < n; i++) {
            int k = a[i] & 0xFF;
            outY[i] = (byte) (((srcY[i] & 0xFF) * k + (backY[i] & 0xFF) * (255 - k) + 127) / 255);
        }
        byte[] outU = new byte[cw * ch];
        byte[] outV = new byte[cw * ch];
        for (int yy = 0; yy < ch; yy++) {
            int ay = Math.min(h - 1, yy * 2) * w;
            int row = yy * cw;
            for (int xx = 0; xx < cw; xx++) {
                int k = a[ay + Math.min(w - 1, xx * 2)] & 0xFF;
                int i = row + xx;
                outU[i] = (byte) (((srcU[i] & 0xFF) * k + (backU[i] & 0xFF) * (255 - k) + 127) / 255);
                outV[i] = (byte) (((srcV[i] & 0xFF) * k + (backV[i] & 0xFF) * (255 - k) + 127) / 255);
            }
        }
        writePlane(out.getDataY(), out.getStrideY(), w, h, outY);
        writePlane(out.getDataU(), out.getStrideU(), cw, ch, outU);
        writePlane(out.getDataV(), out.getStrideV(), cw, ch, outV);
        return out;
    }

    /** Builds the full-resolution alpha (person = 255) for the latest mask, in buffer orientation. */
    private boolean ensureAlpha(Mask mask, int w, int h, int rotation, float confidence) {
        if (alpha != null && alphaVersion == mask.version && alphaW == w && alphaH == h
                && alphaConfidence == confidence) {
            return true;
        }
        boolean swap = rotation == 90 || rotation == 270;
        int mbw = swap ? mask.height : mask.width; // mask size in buffer orientation
        int mbh = swap ? mask.width : mask.height;
        if (mbw < 2 || mbh < 2) {
            return false;
        }
        float low = Math.max(0f, confidence - 0.25f);
        float high = Math.min(1f, confidence + 0.15f);
        float span = Math.max(0.01f, high - low);

        JavaI420Buffer small = JavaI420Buffer.allocate(mbw, mbh);
        try {
            ByteBuffer y = small.getDataY();
            int stride = small.getStrideY();
            for (int by = 0; by < mbh; by++) {
                for (int bx = 0; bx < mbw; bx++) {
                    int ux;
                    int uy;
                    switch (rotation) {
                        case 90: ux = mbh - 1 - by; uy = bx; break;
                        case 180: ux = mbw - 1 - bx; uy = mbh - 1 - by; break;
                        case 270: ux = by; uy = mbw - 1 - bx; break;
                        default: ux = bx; uy = by; break;
                    }
                    float t = (mask.values[uy * mask.width + ux] - low) / span;
                    t = t < 0f ? 0f : (t > 1f ? 1f : t);
                    t = t * t * (3f - 2f * t); // smoothstep
                    y.put(by * stride + bx, (byte) Math.round(t * 255f));
                }
            }
            VideoFrame.Buffer scaled = small.cropAndScale(0, 0, mbw, mbh, w, h);
            VideoFrame.I420Buffer big = scaled.toI420();
            scaled.release();
            try {
                alpha = readPlane(big.getDataY(), big.getStrideY(), w, h, alpha);
            } finally {
                big.release();
            }
        } finally {
            small.release();
        }
        alphaVersion = mask.version;
        alphaW = w;
        alphaH = h;
        alphaConfidence = confidence;
        return true;
    }

    /** Fills bgY/bgU/bgV with a blurred copy of the frame: scale down, box blur twice, scale back up. */
    private void blurBackground(VideoFrame.I420Buffer src, int w, int h, int radius) {
        int factor = Math.max(3, Math.min(16, 2 + radius / 2));
        int sw = Math.max(8, (w / factor) & ~1);
        int sh = Math.max(8, (h / factor) & ~1);
        VideoFrame.Buffer downBuffer = src.cropAndScale(0, 0, w, h, sw, sh);
        VideoFrame.I420Buffer down = downBuffer.toI420();
        downBuffer.release();
        JavaI420Buffer blurred = JavaI420Buffer.allocate(sw, sh);
        try {
            int scw = (sw + 1) / 2;
            int sch = (sh + 1) / 2;
            byte[] py = readPlane(down.getDataY(), down.getStrideY(), sw, sh, null);
            byte[] pu = readPlane(down.getDataU(), down.getStrideU(), scw, sch, null);
            byte[] pv = readPlane(down.getDataV(), down.getStrideV(), scw, sch, null);
            int passes = radius > 16 ? 3 : 2;
            for (int p = 0; p < passes; p++) {
                boxBlur(py, sw, sh);
                boxBlur(pu, scw, sch);
                boxBlur(pv, scw, sch);
            }
            writePlane(blurred.getDataY(), blurred.getStrideY(), sw, sh, py);
            writePlane(blurred.getDataU(), blurred.getStrideU(), scw, sch, pu);
            writePlane(blurred.getDataV(), blurred.getStrideV(), scw, sch, pv);
        } finally {
            down.release();
        }
        VideoFrame.Buffer upBuffer = blurred.cropAndScale(0, 0, sw, sh, w, h);
        blurred.release();
        VideoFrame.I420Buffer up = upBuffer.toI420();
        upBuffer.release();
        try {
            int cw = (w + 1) / 2;
            int ch = (h + 1) / 2;
            bgY = readPlane(up.getDataY(), up.getStrideY(), w, h, bgY);
            bgU = readPlane(up.getDataU(), up.getStrideU(), cw, ch, bgU);
            bgV = readPlane(up.getDataV(), up.getStrideV(), cw, ch, bgV);
        } finally {
            up.release();
        }
    }

    /** 3x3 box blur in place (edges clamped). */
    private static void boxBlur(byte[] plane, int w, int h) {
        int[] tmp = new int[w * h];
        for (int y = 0; y < h; y++) {
            int row = y * w;
            for (int x = 0; x < w; x++) {
                int l = plane[row + Math.max(0, x - 1)] & 0xFF;
                int c = plane[row + x] & 0xFF;
                int r = plane[row + Math.min(w - 1, x + 1)] & 0xFF;
                tmp[row + x] = l + c + r;
            }
        }
        for (int y = 0; y < h; y++) {
            int up = Math.max(0, y - 1) * w;
            int row = y * w;
            int down = Math.min(h - 1, y + 1) * w;
            for (int x = 0; x < w; x++) {
                plane[row + x] = (byte) ((tmp[up + x] + tmp[row + x] + tmp[down + x] + 4) / 9);
            }
        }
    }

    /** Converts the background image ("cover" fit, upright) to I420 planes in buffer orientation. */
    private boolean ensureImage(BackgroundSettings.Snapshot settings, int w, int h, int rotation) {
        if (imageY != null && imageVersion == settings.imageVersion && imageW == w && imageH == h
                && imageRotation == rotation) {
            return true;
        }
        Bitmap image = settings.image;
        if (image == null || image.isRecycled()) {
            return false;
        }
        boolean swap = rotation == 90 || rotation == 270;
        int uw = swap ? h : w; // upright output size
        int uh = swap ? w : h;

        Bitmap oriented = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(oriented);
        Matrix matrix = new Matrix();
        float scale = Math.max(uw / (float) image.getWidth(), uh / (float) image.getHeight());
        // Cover-fit into the upright box, centred.
        matrix.postScale(scale, scale);
        matrix.postTranslate((uw - image.getWidth() * scale) / 2f, (uh - image.getHeight() * scale) / 2f);
        // Rotate the upright picture back into buffer orientation (the receiver rotates it forward again).
        matrix.postTranslate(-uw / 2f, -uh / 2f);
        matrix.postRotate(-rotation);
        matrix.postTranslate(w / 2f, h / 2f);
        canvas.drawBitmap(image, matrix, new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG));

        int[] argb = new int[w * h];
        oriented.getPixels(argb, 0, w, 0, 0, w, h);
        oriented.recycle();

        int cw = (w + 1) / 2;
        int ch = (h + 1) / 2;
        byte[] py = new byte[w * h];
        byte[] pu = new byte[cw * ch];
        byte[] pv = new byte[cw * ch];
        for (int i = 0; i < w * h; i++) {
            int p = argb[i];
            int r = (p >> 16) & 0xFF;
            int g = (p >> 8) & 0xFF;
            int b = p & 0xFF;
            py[i] = (byte) (((66 * r + 129 * g + 25 * b + 128) >> 8) + 16);
        }
        for (int y = 0; y < ch; y++) {
            for (int x = 0; x < cw; x++) {
                int r = 0;
                int g = 0;
                int b = 0;
                int n = 0;
                for (int dy = 0; dy < 2; dy++) {
                    int yy = Math.min(h - 1, y * 2 + dy);
                    for (int dx = 0; dx < 2; dx++) {
                        int xx = Math.min(w - 1, x * 2 + dx);
                        int p = argb[yy * w + xx];
                        r += (p >> 16) & 0xFF;
                        g += (p >> 8) & 0xFF;
                        b += p & 0xFF;
                        n++;
                    }
                }
                r /= n;
                g /= n;
                b /= n;
                pu[y * cw + x] = (byte) (((-38 * r - 74 * g + 112 * b + 128) >> 8) + 128);
                pv[y * cw + x] = (byte) (((112 * r - 94 * g - 18 * b + 128) >> 8) + 128);
            }
        }
        imageY = py;
        imageU = pu;
        imageV = pv;
        imageVersion = settings.imageVersion;
        imageW = w;
        imageH = h;
        imageRotation = rotation;
        return true;
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Plane helpers

    private static byte[] readPlane(ByteBuffer plane, int stride, int width, int height, byte[] reuse) {
        byte[] out = (reuse != null && reuse.length == width * height) ? reuse : new byte[width * height];
        ByteBuffer view = plane.duplicate();
        if (stride == width) {
            view.position(0);
            view.get(out, 0, width * height);
        } else {
            for (int y = 0; y < height; y++) {
                view.position(y * stride);
                view.get(out, y * width, width);
            }
        }
        return out;
    }

    private static void writePlane(ByteBuffer plane, int stride, int width, int height, byte[] data) {
        ByteBuffer view = plane.duplicate();
        if (stride == width) {
            view.position(0);
            view.put(data, 0, width * height);
        } else {
            for (int y = 0; y < height; y++) {
                view.position(y * stride);
                view.put(data, y * width, width);
            }
        }
    }

    private static int clamp(int value) {
        return value < 0 ? 0 : (value > 255 ? 255 : value);
    }
}
