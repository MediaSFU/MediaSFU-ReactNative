package com.mediasfu.reactnative;

import android.content.Context;

/** Built with mediasfuVirtualBackground=false: no segmentation library, no background effect. */
final class BackgroundEffects {
    private BackgroundEffects() {}

    static void register(Context context) {}

    static boolean isAvailable() {
        return false;
    }

    static String unavailableReason() {
        return "Virtual backgrounds were left out of this build (mediasfuVirtualBackground=false).";
    }
}
