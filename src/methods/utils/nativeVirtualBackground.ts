import { Platform } from 'react-native';
import {
  MEDIASFU_BACKGROUND_EFFECT,
  NativeBackgroundOptions,
  getNativeMediaCapabilities,
  setNativeBackgroundOptions,
} from '../../native/mediasfuNative';

/**
 * Virtual backgrounds on Android and iOS.
 *
 * The SDK's native `mediasfu-background` effect runs inside react-native-webrtc's capture pipeline (ML Kit selfie
 * segmentation on Android, Vision person segmentation on iOS 15+), so the local preview, the published video and any
 * recording all carry the same background. The choice is kept for the session and applied again to each new camera
 * track (camera switch, video off/on).
 *
 * @example
 * ```ts
 * await applyNativeVirtualBackground({ stream: localStreamVideo, options: { mode: 'blur', blurRadius: 12 } });
 * await applyNativeVirtualBackground({ stream: localStreamVideo, options: { mode: 'image', imageUri: 'https://…/office.jpg' } });
 * await clearNativeVirtualBackground({ stream: localStreamVideo });
 * ```
 */

let current: NativeBackgroundOptions = { mode: 'none' };

/** The background chosen this session (`mode: 'none'` when off). */
export const getNativeVirtualBackground = (): NativeBackgroundOptions => ({ ...current });

const videoTracksOf = (stream: any): any[] => {
  if (!stream) {return [];}
  if (typeof stream.getVideoTracks === 'function') {return stream.getVideoTracks();}
  return stream.kind === 'video' ? [stream] : [];
};

const setEffects = (track: any, on: boolean): boolean => {
  if (!track || track.remote || typeof track._setVideoEffects !== 'function') {return false;}
  try {
    if (on) {
      track._setVideoEffects([MEDIASFU_BACKGROUND_EFFECT]);
    } else {
      // Android removes the processor on null; iOS needs an array (an empty one passes frames through).
      track._setVideoEffects(Platform.OS === 'android' ? null : []);
    }
    return true;
  } catch (error) {
    console.log('MediaSFU: could not set the video effect', error);
    return false;
  }
};

/** True when this build can run virtual backgrounds on the camera. */
export const isNativeVirtualBackgroundSupported = async (): Promise<boolean> => {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {return false;}
  const capabilities = await getNativeMediaCapabilities();
  return capabilities.virtualBackground;
};

export interface ApplyNativeVirtualBackgroundOptions {
  /** The local camera stream or track (`localStreamVideo`). May be null when the camera is off: the choice is kept. */
  stream?: any;
  options: NativeBackgroundOptions;
}

/** Sets the background and attaches the effect to the camera track. Resolves false if it could not be applied. */
export const applyNativeVirtualBackground = async ({
  stream,
  options,
}: ApplyNativeVirtualBackgroundOptions): Promise<boolean> => {
  if (!(await isNativeVirtualBackgroundSupported())) {return false;}
  const ok = await setNativeBackgroundOptions(options);
  if (!ok) {return false;}
  current = { ...options };
  const on = options.mode !== 'none';
  for (const track of videoTracksOf(stream)) {setEffects(track, on);}
  return true;
};

/** Turns the background off for the session. */
export const clearNativeVirtualBackground = async ({ stream }: { stream?: any } = {}): Promise<void> => {
  current = { mode: 'none' };
  await setNativeBackgroundOptions({ mode: 'none' });
  for (const track of videoTracksOf(stream)) {setEffects(track, false);}
};

/** Called for each new camera stream: attaches the session's background, if one is chosen. */
export const applyStoredNativeVirtualBackground = (stream: any): void => {
  if (current.mode === 'none') {return;}
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {return;}
  for (const track of videoTracksOf(stream)) {setEffects(track, true);}
};
