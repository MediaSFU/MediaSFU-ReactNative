package com.mediasfu.reactnative;

import android.content.Context;
import android.util.Log;

import com.oney.WebRTCModule.videoEffects.ProcessorProvider;

/** Registers the {@code mediasfu-background} effect with react-native-webrtc's ProcessorProvider. */
final class BackgroundEffects {
    static final String NAME = "mediasfu-background";
    private static boolean registered;

    private BackgroundEffects() {}

    static synchronized void register(Context context) {
        if (registered) {
            return;
        }
        try {
            ProcessorProvider.addProcessor(NAME, BackgroundProcessor::new);
            registered = true;
        } catch (Throwable error) {
            Log.e("MediasfuNative", "Could not register the background effect", error);
        }
    }

    static boolean isAvailable() {
        return registered;
    }

    static String unavailableReason() {
        return registered ? null : "The background effect could not be registered with react-native-webrtc.";
    }
}
