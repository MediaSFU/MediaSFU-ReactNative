/**
 * Native screen sharing (Android MediaProjection / iOS broadcast extension) and virtual backgrounds, with the
 * SDK's native module and react-native-webrtc replaced by fakes.
 */
import { AppState, DeviceEventEmitter, NativeModules, Platform } from 'react-native';

const mockGetDisplayMedia = jest.fn();
jest.mock('../src/methods/utils/webrtc/webrtc', () => ({
  RTCView: 'RTCView',
  MediaStream: class {},
  MediaStreamTrack: class {},
  mediaDevices: { getDisplayMedia: (...args: any[]) => mockGetDisplayMedia(...args) },
  registerGlobals: () => {},
}));

// Route NativeEventEmitter through DeviceEventEmitter so tests can emit broadcast events.
jest.mock('react-native/Libraries/EventEmitter/NativeEventEmitter', () => {
  const { DeviceEventEmitter: emitter } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: class {
      addListener(name: string, fn: (...args: any[]) => void) { return emitter.addListener(name, fn); }
      removeAllListeners(name: string) { emitter.removeAllListeners(name); }
    },
  };
});

const setPlatform = (os: string) => jest.replaceProperty(Platform, 'OS', os as any);

const makeScreenStream = () => {
  const track = { kind: 'video', stop: jest.fn() };
  return {
    track,
    stream: {
      getTracks: () => [track],
      getVideoTracks: () => [track],
      getAudioTracks: (): any[] => [],
      removeTrack: jest.fn(),
    } as any,
  };
};

const fakeModule = (capabilities: Record<string, any>) => ({
  getCapabilities: jest.fn(async () => capabilities),
  setBackgroundOptions: jest.fn(async () => true),
  stopBroadcast: jest.fn(),
  addListener: jest.fn(),
  removeListeners: jest.fn(),
});

const buildParameters = (overrides: Record<string, any> = {}) => ({
  shared: false,
  showAlert: jest.fn(),
  updateShared: jest.fn(),
  mediaDevices: {},
  onWeb: false,
  socket: {},
  supportsScreenAudio: true,
  screenAudioMode: 'ask',
  screenAudioPrompt: jest.fn(),
  streamSuccessScreen: jest.fn(async () => {}),
  getUpdatedAllParams: () => ({}),
  ...overrides,
}) as any;

// Each test loads the SDK modules fresh, so the capability cache and the picker registration start empty.
const load = () => {
  let modules: any;
  jest.isolateModules(() => {
    modules = {
      startShareScreen: require('../src/consumers/startShareScreen').startShareScreen,
      stopShare: require('../src/consumers/screenCapture').finishCustomScreenCapture,
      registerBroadcastPicker: require('../src/consumers/nativeScreenCapture').registerBroadcastPicker,
      vb: require('../src/methods/utils/nativeVirtualBackground'),
    };
  });
  return modules;
};

afterEach(() => {
  delete (NativeModules as any).MediasfuNative;
  mockGetDisplayMedia.mockReset();
  DeviceEventEmitter.removeAllListeners('MediasfuBroadcast');
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('native screen share: Android', () => {
  it('captures with getDisplayMedia and publishes, without asking about audio', async () => {
    setPlatform('android');
    (NativeModules as any).MediasfuNative = fakeModule({ screenCapture: true, virtualBackground: true });
    const { stream } = makeScreenStream();
    mockGetDisplayMedia.mockResolvedValue(stream);
    const { startShareScreen } = load();
    const parameters = buildParameters();

    await startShareScreen({ parameters });

    expect(mockGetDisplayMedia).toHaveBeenCalledWith({ video: true });
    expect(parameters.screenAudioPrompt).not.toHaveBeenCalled();
    expect(parameters.streamSuccessScreen).toHaveBeenCalledWith(expect.objectContaining({ stream }));
    expect(parameters.updateShared).toHaveBeenLastCalledWith(true);
  });

  it('treats a refused consent prompt as a quiet cancel', async () => {
    setPlatform('android');
    (NativeModules as any).MediasfuNative = fakeModule({ screenCapture: true });
    mockGetDisplayMedia.mockRejectedValue({ name: 'DOMException', message: 'NotAllowedError' });
    const { startShareScreen } = load();
    const parameters = buildParameters();

    await startShareScreen({ parameters });

    expect(parameters.streamSuccessScreen).not.toHaveBeenCalled();
    expect(parameters.showAlert).not.toHaveBeenCalled();
    expect(parameters.updateShared).toHaveBeenLastCalledWith(false);
  });

  it('does not start when the manifest lacks the media-projection permission', async () => {
    setPlatform('android');
    (NativeModules as any).MediasfuNative = fakeModule({
      screenCapture: false,
      screenCaptureIssue: 'The app manifest is missing FOREGROUND_SERVICE / FOREGROUND_SERVICE_MEDIA_PROJECTION.',
    });
    const { startShareScreen } = load();
    const parameters = buildParameters();

    await startShareScreen({ parameters });

    expect(mockGetDisplayMedia).not.toHaveBeenCalled();
    expect(parameters.showAlert).toHaveBeenCalledWith(expect.objectContaining({
      message: 'Screen sharing is not set up in this app build.',
    }));
    expect(parameters.updateShared).toHaveBeenLastCalledWith(false);
  });

  it('stops the capture tracks when the share ends', async () => {
    setPlatform('android');
    (NativeModules as any).MediasfuNative = fakeModule({ screenCapture: true });
    const { stream, track } = makeScreenStream();
    mockGetDisplayMedia.mockResolvedValue(stream);
    const { startShareScreen, stopShare } = load();
    const parameters = buildParameters();

    await startShareScreen({ parameters });
    await stopShare(parameters);

    expect(track.stop).toHaveBeenCalled();
  });
});

describe('native screen share: iOS', () => {
  it('opens the socket, shows the broadcast picker and publishes once the extension starts', async () => {
    setPlatform('ios');
    const module = fakeModule({ screenCapture: true });
    (NativeModules as any).MediasfuNative = module;
    const { stream } = makeScreenStream();
    const order: string[] = [];
    mockGetDisplayMedia.mockImplementation(async () => { order.push('getDisplayMedia'); return stream; });
    const { startShareScreen, registerBroadcastPicker, stopShare } = load();
    registerBroadcastPicker(() => {
      order.push('picker');
      setTimeout(() => DeviceEventEmitter.emit('MediasfuBroadcast', { state: 'started' }), 0);
      return true;
    });
    const parameters = buildParameters();

    await startShareScreen({ parameters });

    expect(order).toEqual(['getDisplayMedia', 'picker']);
    expect(parameters.streamSuccessScreen).toHaveBeenCalledWith(expect.objectContaining({ stream }));
    expect(parameters.updateShared).toHaveBeenLastCalledWith(true);

    await stopShare(parameters);
    expect(module.stopBroadcast).toHaveBeenCalled();
  });

  it('cancels when the picker closes without a broadcast', async () => {
    jest.useFakeTimers();
    setPlatform('ios');
    (NativeModules as any).MediasfuNative = fakeModule({ screenCapture: true });
    const { stream, track } = makeScreenStream();
    mockGetDisplayMedia.mockResolvedValue(stream);
    let appStateListener: (state: string) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: any) => {
      appStateListener = fn;
      return { remove: jest.fn() };
    }) as any);
    const { startShareScreen, registerBroadcastPicker } = load();
    registerBroadcastPicker(() => true);
    const parameters = buildParameters();

    const pending = startShareScreen({ parameters });
    await jest.advanceTimersByTimeAsync(0);
    appStateListener('inactive'); // the system sheet is up
    appStateListener('active'); // the user closed it
    await jest.advanceTimersByTimeAsync(6500);
    await pending;

    expect(track.stop).toHaveBeenCalled();
    expect(parameters.streamSuccessScreen).not.toHaveBeenCalled();
    expect(parameters.showAlert).not.toHaveBeenCalled();
    expect(parameters.updateShared).toHaveBeenLastCalledWith(false);
  });

  it('reports a missing picker host instead of hanging', async () => {
    setPlatform('ios');
    (NativeModules as any).MediasfuNative = fakeModule({ screenCapture: true });
    const { startShareScreen } = load();
    const parameters = buildParameters();

    await startShareScreen({ parameters });

    expect(mockGetDisplayMedia).not.toHaveBeenCalled();
    expect(parameters.showAlert).toHaveBeenCalledWith(expect.objectContaining({
      message: 'Could not share screen, check and retry',
    }));
    expect(parameters.updateShared).toHaveBeenLastCalledWith(false);
  });

  it('does not start without the extension set up', async () => {
    setPlatform('ios');
    (NativeModules as any).MediasfuNative = fakeModule({
      screenCapture: false,
      screenCaptureIssue: 'Info.plist needs RTCAppGroupIdentifier and RTCScreenSharingExtension.',
    });
    const { startShareScreen, registerBroadcastPicker } = load();
    const picker = jest.fn(() => true);
    registerBroadcastPicker(picker);
    const parameters = buildParameters();

    await startShareScreen({ parameters });

    expect(picker).not.toHaveBeenCalled();
    expect(parameters.showAlert).toHaveBeenCalledWith(expect.objectContaining({
      message: 'Screen sharing is not set up in this app build.',
    }));
  });

  it('keeps an app-supplied capture ahead of the built-in one', async () => {
    setPlatform('ios');
    (NativeModules as any).MediasfuNative = fakeModule({ screenCapture: true });
    const { stream } = makeScreenStream();
    const capture = jest.fn(async () => stream);
    const { startShareScreen } = load();
    const parameters = buildParameters({ screenCapture: capture });

    await startShareScreen({ parameters });

    expect(capture).toHaveBeenCalled();
    expect(mockGetDisplayMedia).not.toHaveBeenCalled();
  });
});

describe('native virtual backgrounds', () => {
  const cameraStream = () => {
    const track = { kind: 'video', remote: false, _setVideoEffects: jest.fn() };
    return { track, stream: { getVideoTracks: () => [track] } };
  };

  it('sets the options and attaches the effect to the camera track', async () => {
    setPlatform('android');
    const module = fakeModule({ virtualBackground: true });
    (NativeModules as any).MediasfuNative = module;
    const { vb } = load();
    const { stream, track } = cameraStream();

    expect(await vb.applyNativeVirtualBackground({ stream, options: { mode: 'blur', blurRadius: 8 } })).toBe(true);

    expect(module.setBackgroundOptions).toHaveBeenCalledWith(expect.objectContaining({ mode: 'blur', blurRadius: 8 }));
    expect(track._setVideoEffects).toHaveBeenCalledWith(['mediasfu-background']);
    expect(vb.getNativeVirtualBackground()).toEqual({ mode: 'blur', blurRadius: 8 });
  });

  it('follows new camera tracks and turns off per platform', async () => {
    setPlatform('ios');
    (NativeModules as any).MediasfuNative = fakeModule({ virtualBackground: true });
    const { vb } = load();
    await vb.applyNativeVirtualBackground({ options: { mode: 'image', imageUri: 'https://example.com/bg.jpg' } });

    const next = cameraStream();
    vb.applyStoredNativeVirtualBackground(next.stream);
    expect(next.track._setVideoEffects).toHaveBeenCalledWith(['mediasfu-background']);

    await vb.clearNativeVirtualBackground({ stream: next.stream });
    expect(next.track._setVideoEffects).toHaveBeenLastCalledWith([]);

    const after = cameraStream();
    vb.applyStoredNativeVirtualBackground(after.stream);
    expect(after.track._setVideoEffects).not.toHaveBeenCalled();
  });

  it('removes the processor with null on Android', async () => {
    setPlatform('android');
    (NativeModules as any).MediasfuNative = fakeModule({ virtualBackground: true });
    const { vb } = load();
    const { stream, track } = cameraStream();
    await vb.applyNativeVirtualBackground({ stream, options: { mode: 'blur' } });
    await vb.clearNativeVirtualBackground({ stream });
    expect(track._setVideoEffects).toHaveBeenLastCalledWith(null);
  });

  it('is unavailable without the native module, on the web and when the build left it out', async () => {
    setPlatform('android');
    let { vb } = load();
    expect(await vb.isNativeVirtualBackgroundSupported()).toBe(false);
    expect(await vb.applyNativeVirtualBackground({ options: { mode: 'blur' } })).toBe(false);

    (NativeModules as any).MediasfuNative = fakeModule({ virtualBackground: false, virtualBackgroundIssue: 'left out' });
    ({ vb } = load());
    expect(await vb.isNativeVirtualBackgroundSupported()).toBe(false);

    setPlatform('web');
    ({ vb } = load());
    expect(await vb.isNativeVirtualBackgroundSupported()).toBe(false);
  });
});
