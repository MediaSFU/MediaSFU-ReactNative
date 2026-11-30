import { NativeEventEmitter, NativeModules, Platform } from 'react-native';

/**
 * Bridge to the SDK's own native module (`MediasfuNative`, Android + iOS).
 *
 * The module ships inside the package (`native/android`, `native/ios`, linked by autolinking). It turns on
 * react-native-webrtc's MediaProjection foreground service on Android, reports whether the host app is set up for
 * screen sharing (iOS broadcast extension + app group), relays the broadcast extension's start/stop, and registers
 * the `mediasfu-background` video effect used for blur and image backgrounds.
 *
 * Everything here degrades to "not available" when the module is missing (web, Expo Go, or an app that was not
 * rebuilt after installing the SDK), so callers never need to guard against a crash.
 */

export interface NativeMediaCapabilities {
  /** The native module is linked into this build. */
  linked: boolean;
  /** Screen sharing can start: Android with the media-projection permission declared, or iOS with the extension set up. */
  screenCapture: boolean;
  /** Why screen sharing is unavailable, when it is. */
  screenCaptureIssue?: string;
  /** Blur and image backgrounds can run on the camera track. */
  virtualBackground: boolean;
  /** Why backgrounds are unavailable, when they are. */
  virtualBackgroundIssue?: string;
  /** iOS: the app group shared with the broadcast extension. */
  appGroup?: string;
  /** iOS: the broadcast extension's bundle id. */
  broadcastExtension?: string;
}

export type NativeBackgroundMode = 'none' | 'blur' | 'image';

export interface NativeBackgroundOptions {
  mode: NativeBackgroundMode;
  /** Blur strength, 1–25 (default 12). Used when `mode` is `blur`. */
  blurRadius?: number;
  /**
   * Image for `mode: 'image'`: an `https://` URL, a `file://` path, a `data:image/...;base64,` URI, or a value from
   * `Image.resolveAssetSource(require('./bg.jpg')).uri`. Fitted to the camera frame like CSS `cover`.
   */
  imageUri?: string;
  /** How sure the model must be that a pixel is the person, 0–1 (default 0.6). */
  confidence?: number;
}

/** The effect name registered with react-native-webrtc's ProcessorProvider on both platforms. */
export const MEDIASFU_BACKGROUND_EFFECT = 'mediasfu-background';

const NOT_LINKED = 'The mediasfu native module is not in this build. Rebuild the app (npx pod-install / gradle) '
  + 'after installing the SDK; Expo Go cannot load it, use a development build.';

const getModule = (): any => {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {return null;}
  return (NativeModules as any).MediasfuNative ?? null;
};

export const isMediasfuNativeLinked = (): boolean => !!getModule();

let cachedCapabilities: NativeMediaCapabilities | null = null;

/** Reads what this build can do natively. Cached after the first successful call. */
export const getNativeMediaCapabilities = async (refresh = false): Promise<NativeMediaCapabilities> => {
  if (cachedCapabilities && !refresh) {return cachedCapabilities;}
  const mod = getModule();
  if (!mod?.getCapabilities) {
    return {
      linked: false,
      screenCapture: false,
      screenCaptureIssue: NOT_LINKED,
      virtualBackground: false,
      virtualBackgroundIssue: NOT_LINKED,
    };
  }
  try {
    const raw = await mod.getCapabilities();
    cachedCapabilities = {
      linked: true,
      screenCapture: !!raw?.screenCapture,
      screenCaptureIssue: raw?.screenCaptureIssue || undefined,
      virtualBackground: !!raw?.virtualBackground,
      virtualBackgroundIssue: raw?.virtualBackgroundIssue || undefined,
      appGroup: raw?.appGroup || undefined,
      broadcastExtension: raw?.broadcastExtension || undefined,
    };
    return cachedCapabilities;
  } catch (error) {
    return {
      linked: true,
      screenCapture: false,
      screenCaptureIssue: String((error as Error)?.message || error),
      virtualBackground: false,
      virtualBackgroundIssue: String((error as Error)?.message || error),
    };
  }
};

/** Synchronous best guess, for deciding whether to show a button before the async check returns. */
export const getCachedNativeMediaCapabilities = (): NativeMediaCapabilities | null => cachedCapabilities;

/** Sets the background the `mediasfu-background` effect draws. Takes effect on the next frame. */
export const setNativeBackgroundOptions = async (options: NativeBackgroundOptions): Promise<boolean> => {
  const mod = getModule();
  if (!mod?.setBackgroundOptions) {return false;}
  try {
    await mod.setBackgroundOptions({
      mode: options.mode,
      blurRadius: options.blurRadius ?? 12,
      imageUri: options.imageUri ?? '',
      confidence: options.confidence ?? 0.6,
    });
    return true;
  } catch (error) {
    console.log('MediaSFU: could not set background options', error);
    return false;
  }
};

type BroadcastEvent = 'started' | 'finished';

let emitter: NativeEventEmitter | null = null;
const getEmitter = (): NativeEventEmitter | null => {
  const mod = getModule();
  if (!mod) {return null;}
  if (!emitter) {
    // iOS needs the module; Android's NativeEventEmitter ignores it but warns without addListener/removeListeners.
    emitter = new NativeEventEmitter(Platform.OS === 'ios' ? mod : undefined);
  }
  return emitter;
};

/** iOS: listens for the broadcast extension starting or finishing (Darwin notifications relayed by the module). */
export const onBroadcastEvent = (listener: (event: BroadcastEvent) => void): (() => void) => {
  const em = getEmitter();
  if (!em || Platform.OS !== 'ios') {return () => undefined;}
  const subscription = em.addListener('MediasfuBroadcast', (payload: { state?: string }) => {
    if (payload?.state === 'started' || payload?.state === 'finished') {listener(payload.state);}
  });
  return () => subscription.remove();
};

/** iOS: asks a running broadcast extension to finish (used when the share stops from the app). */
export const stopBroadcastExtension = (): void => {
  const mod = getModule();
  if (Platform.OS === 'ios' && mod?.stopBroadcast) {
    try {
      mod.stopBroadcast();
    } catch {
      // The extension also ends when the app closes its socket.
    }
  }
};
