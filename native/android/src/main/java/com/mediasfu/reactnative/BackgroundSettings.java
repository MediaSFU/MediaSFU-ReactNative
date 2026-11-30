package com.mediasfu.reactnative;

import android.graphics.Bitmap;

/**
 * What the background effect draws. Written from the JS thread, read on the capture thread: every field is volatile
 * and the effect reads a consistent snapshot through {@link #snapshot()}.
 */
public final class BackgroundSettings {
    public static final int MODE_NONE = 0;
    public static final int MODE_BLUR = 1;
    public static final int MODE_IMAGE = 2;

    public static final class Snapshot {
        public final int mode;
        public final int blurRadius;
        public final float confidence;
        public final Bitmap image;
        public final long imageVersion;

        Snapshot(int mode, int blurRadius, float confidence, Bitmap image, long imageVersion) {
            this.mode = mode;
            this.blurRadius = blurRadius;
            this.confidence = confidence;
            this.image = image;
            this.imageVersion = imageVersion;
        }
    }

    private static volatile Snapshot current = new Snapshot(MODE_NONE, 12, 0.6f, null, 0);
    private static long imageVersion = 0;

    private BackgroundSettings() {}

    public static Snapshot snapshot() {
        return current;
    }

    public static synchronized void set(int mode, int blurRadius, float confidence, Bitmap image) {
        Snapshot previous = current;
        long version = previous.imageVersion;
        if (image != previous.image) {
            version = ++imageVersion;
        }
        int radius = Math.max(1, Math.min(25, blurRadius));
        float conf = Math.max(0.05f, Math.min(0.95f, confidence));
        current = new Snapshot(mode, radius, conf, image, version);
    }
}
