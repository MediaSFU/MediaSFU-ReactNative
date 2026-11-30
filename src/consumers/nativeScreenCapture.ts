import { AppState, AppStateStatus, Platform } from 'react-native';
import { mediaDevices } from '../methods/utils/webrtc/webrtc';
import type { MediaStream } from '../@types/types';
import type { ScreenCaptureProvider, ScreenCaptureRequest } from './screenCapture';
import {
  getNativeMediaCapabilities,
  onBroadcastEvent,
  stopBroadcastExtension,
} from '../native/mediasfuNative';

/**
 * Built-in screen capture for Android and iOS.
 *
 * - Android: react-native-webrtc's `getDisplayMedia` (MediaProjection). The SDK's native module turns on
 *   react-native-webrtc's `mediaProjection` foreground service, which starts after the user consents and before
 *   capture begins, as Android 14 requires. The app must declare `FOREGROUND_SERVICE_MEDIA_PROJECTION`.
 * - iOS: a ReplayKit Broadcast Upload Extension (shipped in `native/ios/BroadcastExtension`) sends frames to the app
 *   over a socket in a shared app group. The SDK opens the socket, then shows the system broadcast picker.
 *
 * Used automatically when no `uiOverrides.screenCapture` is given and the build is set up for it. Expo Go cannot
 * share the screen: it needs a development build with the config plugin.
 */

/** Thrown when this build cannot share the screen; the message says what is missing. */
export class NativeScreenCaptureUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NativeScreenCaptureUnavailableError';
  }
}

type PickerPresenter = () => boolean;
let presentPicker: PickerPresenter | null = null;

/** Registered by `NativeScreenCaptureHost` (iOS) so the provider can open the system broadcast picker. */
export const registerBroadcastPicker = (presenter: PickerPresenter | null): void => {
  presentPicker = presenter;
};

export const isBroadcastPickerMounted = (): boolean => !!presentPicker;

const isUserCancel = (error: any): boolean => {
  const text = `${error?.name ?? ''} ${error?.message ?? ''}`;
  return /NotAllowed|cancel|denied/i.test(text);
};

const stopStream = (stream: MediaStream | null | undefined): void => {
  const tracks: any[] = (stream as any)?.getTracks?.() ?? [];
  for (const track of tracks) {
    try {
      track.stop?.();
    } catch {
      // Already stopped.
    }
  }
};

/**
 * iOS: waits for the broadcast extension to report that it started. The picker is a system sheet: the app goes
 * inactive while it shows and becomes active again when it closes (after the 3-second countdown, or on cancel).
 * Once the app is active again and no start has arrived within `settleMs`, the user cancelled.
 */
const waitForBroadcastStart = (timeoutMs = 60000, settleMs = 6000): Promise<boolean> => new Promise((resolve) => {
  let done = false;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  let leftForeground = false;

  const finish = (started: boolean) => {
    if (done) {return;}
    done = true;
    unsubscribe();
    appStateSub.remove();
    clearTimeout(hardTimer);
    if (settleTimer) {clearTimeout(settleTimer);}
    resolve(started);
  };

  const unsubscribe = onBroadcastEvent((event) => {
    if (event === 'started') {finish(true);}
  });

  const appStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state !== 'active') {
      leftForeground = true;
      if (settleTimer) {clearTimeout(settleTimer);}
      settleTimer = null;
      return;
    }
    if (leftForeground && !settleTimer) {
      settleTimer = setTimeout(() => finish(false), settleMs);
    }
  });

  const hardTimer = setTimeout(() => finish(false), timeoutMs);
});

const captureAndroid = async (): Promise<MediaStream | null> => {
  try {
    return (await (mediaDevices as any).getDisplayMedia({ video: true })) as MediaStream;
  } catch (error) {
    if (isUserCancel(error)) {return null;}
    throw error;
  }
};

const captureIOS = async (): Promise<MediaStream | null> => {
  if (!presentPicker) {
    throw new NativeScreenCaptureUnavailableError(
      'The broadcast picker is not mounted. Render <NativeScreenCaptureHost /> once in your app '
      + '(the prebuilt Mediasfu* rooms already do).',
    );
  }
  // getDisplayMedia opens the socket the extension connects to, so it runs before the picker.
  const stream = (await (mediaDevices as any).getDisplayMedia({ video: true })) as MediaStream;
  const waiting = waitForBroadcastStart();
  if (!presentPicker()) {
    stopStream(stream);
    throw new NativeScreenCaptureUnavailableError('Could not open the iOS broadcast picker.');
  }
  const started = await waiting;
  if (!started) {
    stopStream(stream);
    return null;
  }
  return stream;
};

/** Creates the built-in native screen capture provider. */
export const createNativeScreenCapture = (): ScreenCaptureProvider => ({
  // Neither path captures system audio: Android's AudioPlaybackCapture and ReplayKit's app audio are not wired
  // into react-native-webrtc's display track.
  supportsAudio: false,
  getDisplayMedia: async (_request: ScreenCaptureRequest): Promise<MediaStream | null> => {
    const capabilities = await getNativeMediaCapabilities();
    if (!capabilities.screenCapture) {
      throw new NativeScreenCaptureUnavailableError(
        capabilities.screenCaptureIssue || 'Screen sharing is not set up in this build.',
      );
    }
    return Platform.OS === 'ios' ? captureIOS() : captureAndroid();
  },
  onStop: (stream: MediaStream) => {
    stopStream(stream);
    if (Platform.OS === 'ios') {stopBroadcastExtension();}
  },
});

let builtIn: ScreenCaptureProvider | null = null;

/** The shared built-in provider (Android/iOS only), or null on web. */
export const getNativeScreenCapture = (): ScreenCaptureProvider | null => {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {return null;}
  if (!builtIn) {builtIn = createNativeScreenCapture();}
  return builtIn;
};
