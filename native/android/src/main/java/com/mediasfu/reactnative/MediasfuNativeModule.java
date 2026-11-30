package com.mediasfu.reactnative;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import android.util.Log;

import androidx.annotation.NonNull;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.WritableMap;
import com.oney.WebRTCModule.WebRTCModuleOptions;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * JS name: {@code MediasfuNative}.
 *
 * <ul>
 *   <li>Turns on react-native-webrtc's media-projection foreground service when the app declares
 *       {@code FOREGROUND_SERVICE_MEDIA_PROJECTION} (react-native-webrtc then starts it after the user consents and
 *       before capture begins, as Android 14 requires).</li>
 *   <li>Registers the {@code mediasfu-background} video effect and holds its settings.</li>
 * </ul>
 */
public class MediasfuNativeModule extends ReactContextBaseJavaModule {
    private static final String TAG = "MediasfuNative";
    private static final int MAX_IMAGE_SIDE = 1920;

    private final ExecutorService loader = Executors.newSingleThreadExecutor();

    public MediasfuNativeModule(ReactApplicationContext context) {
        super(context);
        configureScreenCapture(context);
        BackgroundEffects.register(context);
    }

    @NonNull
    @Override
    public String getName() {
        return "MediasfuNative";
    }

    /** True when the merged manifest grants what react-native-webrtc's projection service needs on this OS. */
    static boolean hasProjectionPermissions(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            return true;
        }
        boolean foreground = false;
        boolean projection = Build.VERSION.SDK_INT < 34;
        try {
            PackageInfo info = context.getPackageManager()
                    .getPackageInfo(context.getPackageName(), PackageManager.GET_PERMISSIONS);
            if (info.requestedPermissions != null) {
                for (String permission : info.requestedPermissions) {
                    if ("android.permission.FOREGROUND_SERVICE".equals(permission)) {
                        foreground = true;
                    } else if ("android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION".equals(permission)) {
                        projection = true;
                    }
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Could not read the app's permissions", e);
        }
        return foreground && projection;
    }

    private static void configureScreenCapture(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) {
            return;
        }
        // Only turn the service on when it can legally start; otherwise Android 14 would throw inside the service.
        WebRTCModuleOptions.getInstance().enableMediaProjectionService = hasProjectionPermissions(context);
    }

    @ReactMethod
    public void getCapabilities(Promise promise) {
        Context context = getReactApplicationContext();
        configureScreenCapture(context);
        WritableMap result = Arguments.createMap();

        boolean canProject = hasProjectionPermissions(context);
        result.putBoolean("screenCapture", canProject);
        if (!canProject) {
            result.putString("screenCaptureIssue",
                    "The app manifest is missing FOREGROUND_SERVICE / FOREGROUND_SERVICE_MEDIA_PROJECTION.");
        }

        boolean backgrounds = BackgroundEffects.isAvailable();
        result.putBoolean("virtualBackground", backgrounds);
        if (!backgrounds) {
            result.putString("virtualBackgroundIssue", BackgroundEffects.unavailableReason());
        }
        promise.resolve(result);
    }

    @ReactMethod
    public void setBackgroundOptions(ReadableMap options, Promise promise) {
        final String modeName = options.hasKey("mode") ? options.getString("mode") : "none";
        final int blurRadius = options.hasKey("blurRadius") ? (int) Math.round(options.getDouble("blurRadius")) : 12;
        final float confidence = options.hasKey("confidence") ? (float) options.getDouble("confidence") : 0.6f;
        final String imageUri = options.hasKey("imageUri") ? options.getString("imageUri") : "";

        if ("image".equals(modeName)) {
            loader.execute(() -> {
                Bitmap image = loadBitmap(imageUri);
                if (image == null) {
                    promise.reject("E_BACKGROUND_IMAGE", "Could not load the background image");
                    return;
                }
                BackgroundSettings.set(BackgroundSettings.MODE_IMAGE, blurRadius, confidence, image);
                promise.resolve(true);
            });
            return;
        }
        int mode = "blur".equals(modeName) ? BackgroundSettings.MODE_BLUR : BackgroundSettings.MODE_NONE;
        BackgroundSettings.set(mode, blurRadius, confidence, null);
        promise.resolve(true);
    }

    // Required by NativeEventEmitter on Android (no events are sent from this side).
    @ReactMethod
    public void addListener(String eventName) {}

    @ReactMethod
    public void removeListeners(double count) {}

    private Bitmap loadBitmap(String uri) {
        if (uri == null || uri.isEmpty()) {
            return null;
        }
        try {
            byte[] bytes = null;
            InputStream stream = null;
            if (uri.startsWith("data:")) {
                int comma = uri.indexOf(',');
                bytes = Base64.decode(uri.substring(comma + 1), Base64.DEFAULT);
            } else if (uri.startsWith("http://") || uri.startsWith("https://")) {
                HttpURLConnection connection = (HttpURLConnection) new URL(uri).openConnection();
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(15000);
                stream = connection.getInputStream();
            } else if (uri.startsWith("file://") || uri.startsWith("content://") || uri.startsWith("android.resource://")) {
                stream = getReactApplicationContext().getContentResolver().openInputStream(Uri.parse(uri));
            } else if (uri.startsWith("/")) {
                stream = new java.io.FileInputStream(uri);
            } else {
                // A bundled asset in a release build: Image.resolveAssetSource gives the drawable resource name.
                Context context = getReactApplicationContext();
                int id = context.getResources().getIdentifier(uri, "drawable", context.getPackageName());
                if (id == 0) {
                    id = context.getResources().getIdentifier(uri, "raw", context.getPackageName());
                }
                if (id != 0) {
                    stream = context.getResources().openRawResource(id);
                }
            }
            if (stream != null) {
                bytes = readAll(stream);
            }
            if (bytes == null) {
                return null;
            }
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
            int sample = 1;
            while (Math.max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= MAX_IMAGE_SIDE) {
                sample *= 2;
            }
            BitmapFactory.Options decode = new BitmapFactory.Options();
            decode.inSampleSize = sample;
            decode.inPreferredConfig = Bitmap.Config.ARGB_8888;
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, decode);
        } catch (Exception e) {
            Log.w(TAG, "Background image failed to load: " + uri, e);
            return null;
        }
    }

    private static byte[] readAll(InputStream stream) throws java.io.IOException {
        try {
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buffer = new byte[16384];
            int read;
            while ((read = stream.read(buffer)) != -1) {
                out.write(buffer, 0, read);
            }
            return out.toByteArray();
        } finally {
            stream.close();
        }
    }
}
