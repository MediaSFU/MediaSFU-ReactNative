/**
 * The sharer's own "You're sharing your screen" panel (Android/iOS): what it shows, its Stop button, its compact
 * layout, the opt-out, and the start time that drives its timer.
 */
import React from 'react';
import { Platform, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

// Native WebRTC needs the native module; a tiny stand-in is enough here.
jest.mock('../src/methods/utils/webrtc/webrtc', () => {
  class FakeMediaStream {
    tracks: any[];
    constructor(tracks: any[] = []) { this.tracks = tracks; }
    getAudioTracks() { return this.tracks; }
    getVideoTracks() { return this.tracks; }
    getTracks() { return this.tracks; }
    toURL() { return 'stream-url'; }
  }
  return {
    RTCView: 'RTCView',
    MediaStream: FakeMediaStream,
    MediaStreamTrack: class {},
    mediaDevices: {},
    registerGlobals: () => {},
  };
});
import ScreenShareSelfPanel from '../src/components/displayComponents/ScreenShareSelfPanel';
import {
  finishCustomScreenCapture,
  getScreenShareStartedAt,
  setScreenShareSelfPreview,
  shouldShowScreenShareSelfPanel,
  startCustomScreenCapture,
} from '../src/consumers/screenCapture';

const texts = (tree: TestRenderer.ReactTestRenderer) =>
  tree.root.findAllByType(Text).map((node) => {
    const children = node.props.children;
    return Array.isArray(children) ? children.join('') : String(children);
  });

describe('ScreenShareSelfPanel', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('says what is shared and for how long, and the timer runs', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-30T10:00:05Z'));
    let tree: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <ScreenShareSelfPanel isDarkMode startedAt={Date.parse('2026-11-30T10:00:00Z')} onStop={jest.fn()} />,
      );
    });
    expect(texts(tree!)).toContain("You're sharing your screen");
    expect(texts(tree!)).toContain('Your entire screen  ·  00:05');

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(texts(tree!)).toContain('Your entire screen  ·  00:06');
    act(() => tree!.unmount());
  });

  it('shows hours once the share passes an hour, and no timer without a start time', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-30T11:02:03Z'));
    let tree: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(<ScreenShareSelfPanel startedAt={Date.parse('2026-11-30T10:00:00Z')} />);
    });
    expect(texts(tree!)).toContain('Your entire screen  ·  1:02:03');
    act(() => {
      tree!.update(<ScreenShareSelfPanel startedAt={null} />);
    });
    expect(texts(tree!)).toContain('Your entire screen');
    act(() => tree!.unmount());
  });

  it('Stop calls onStop once, shows Stopping… meanwhile, then returns to Stop sharing', async () => {
    let finish: () => void = () => {};
    const onStop = jest.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
    let tree: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(<ScreenShareSelfPanel onStop={onStop} />);
    });
    const button = () => tree!.root.findByProps({ testID: 'screen-share-self-panel-stop' });

    await act(async () => {
      button().props.onPress();
    });
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(texts(tree!)).toContain('Stopping…');
    expect(button().props.disabled).toBe(true);

    await act(async () => {
      button().props.onPress(); // a second tap while stopping does nothing
    });
    expect(onStop).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish();
    });
    expect(texts(tree!)).toContain('Stop sharing');
    act(() => tree!.unmount());
  });

  it('has no Stop button without onStop', () => {
    let tree: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(<ScreenShareSelfPanel />);
    });
    expect(tree!.root.findAllByProps({ testID: 'screen-share-self-panel-stop' })).toHaveLength(0);
    act(() => tree!.unmount());
  });

  it('drops the detail line in a small tile', () => {
    let tree: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(<ScreenShareSelfPanel detail="Detail line" />);
    });
    expect(texts(tree!)).toContain('Detail line');
    const panel = tree!.root.findByProps({ testID: 'screen-share-self-panel' });
    act(() => {
      panel.props.onLayout({ nativeEvent: { layout: { width: 240, height: 200, x: 0, y: 0 } } });
    });
    expect(texts(tree!)).not.toContain('Detail line');
    act(() => tree!.unmount());
  });
});

describe('screen share self panel switch and start time', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    (Platform as any).OS = originalOS;
    setScreenShareSelfPreview(false);
  });

  it('is on for Android and iOS, off on web, and can be turned off', () => {
    (Platform as any).OS = 'android';
    expect(shouldShowScreenShareSelfPanel()).toBe(true);
    (Platform as any).OS = 'ios';
    expect(shouldShowScreenShareSelfPanel()).toBe(true);
    setScreenShareSelfPreview(true);
    expect(shouldShowScreenShareSelfPanel()).toBe(false);
    setScreenShareSelfPreview(false);
    (Platform as any).OS = 'web';
    expect(shouldShowScreenShareSelfPanel()).toBe(false);
  });

  it('records the start when the share is published and clears it when the share stops', async () => {
    const socket = {};
    const stream = { getAudioTracks: (): any[] => [], getTracks: (): any[] => [] };
    let seenDuringPublish: number | null = null;
    const parameters: any = {
      socket,
      updateShared: jest.fn(),
      showAlert: jest.fn(),
      streamSuccessScreen: jest.fn(async () => {
        // prepopulateUserMedia runs while the stream is published, so the time must already be set.
        seenDuringPublish = getScreenShareStartedAt();
      }),
    };
    const provider = { getDisplayMedia: jest.fn(async () => stream as any), onStop: jest.fn() };

    const before = Date.now();
    await startCustomScreenCapture({ parameters, provider });
    expect(seenDuringPublish).not.toBeNull();
    expect(getScreenShareStartedAt()!).toBeGreaterThanOrEqual(before);
    expect(parameters.updateShared).toHaveBeenCalledWith(true);

    await finishCustomScreenCapture({ socket });
    expect(getScreenShareStartedAt()).toBeNull();
    expect(provider.onStop).toHaveBeenCalledTimes(1);
  });

  it('leaves no start time when publishing fails', async () => {
    const parameters: any = {
      socket: {},
      updateShared: jest.fn(),
      streamSuccessScreen: jest.fn(async () => { throw new Error('transport closed'); }),
    };
    const provider = { getDisplayMedia: jest.fn(async () => ({ getAudioTracks: (): any[] => [] }) as any) };
    await startCustomScreenCapture({ parameters, provider });
    expect(getScreenShareStartedAt()).toBeNull();
  });
});

describe('prepopulateUserMedia while the local user shares', () => {
  // Loaded lazily so the module sees this file's Platform overrides.
  const { prepopulateUserMedia } = require('../src/consumers/prepopulateUserMedia');
  const originalOS = Platform.OS;
  afterEach(() => {
    (Platform as any).OS = originalOS;
    setScreenShareSelfPreview(false);
  });

  const makeParameters = (overrides: Record<string, unknown> = {}) => {
    const parameters: any = {
      participants: [{ id: 'p1', name: 'me', islevel: '2', ScreenID: 'screen-1', videoID: '', muted: false }],
      allVideoStreams: [],
      islevel: '2',
      member: 'me',
      shared: true,
      shareScreenStarted: false,
      eventType: 'conference',
      screenId: 'screen-1',
      forceFullDisplay: false,
      updateMainWindow: true,
      mainScreenFilled: false,
      adminOnMainScreen: false,
      mainScreenPerson: '',
      videoAlreadyOn: false,
      audioAlreadyOn: false,
      oldAllStreams: [],
      checkOrientation: () => 'portrait',
      screenForceFullDisplay: false,
      localStreamScreen: { id: 'local-screen', getVideoTracks: (): any[] => [] },
      remoteScreenStream: [],
      localStreamVideo: null,
      mainHeightWidth: 84,
      isWideScreen: false,
      localUIMode: false,
      whiteboardStarted: false,
      whiteboardEnded: false,
      virtualStream: null,
      keepBackground: false,
      annotateScreenStream: false,
      isDarkModeValue: true,
      updateMainScreenPerson: jest.fn(),
      updateMainScreenFilled: jest.fn(),
      updateAdminOnMainScreen: jest.fn(),
      updateMainHeightWidth: jest.fn(),
      updateScreenForceFullDisplay: jest.fn(),
      updateUpdateMainWindow: jest.fn(),
      updateMainGridStream: jest.fn(),
      clickScreenShare: jest.fn(async () => {}),
      ...overrides,
    };
    parameters.getUpdatedAllParams = () => parameters;
    return parameters;
  };

  it('puts the panel on the main stage on a phone, and Stop goes through clickScreenShare', async () => {
    (Platform as any).OS = 'android';
    const parameters = makeParameters();
    const grid = await prepopulateUserMedia({ name: 'me', parameters });
    expect(Array.isArray(grid)).toBe(true);
    expect(grid).toHaveLength(1);
    expect(grid[0].type).toBe(ScreenShareSelfPanel);
    expect(parameters.updateMainGridStream).toHaveBeenCalledWith(grid);

    await grid[0].props.onStop();
    expect(parameters.clickScreenShare).toHaveBeenCalledWith({ parameters });
  });

  it('keeps the live preview when the app turns the panel off, when annotating, and on web', async () => {
    (Platform as any).OS = 'android';
    setScreenShareSelfPreview(true);
    let grid = await prepopulateUserMedia({ name: 'me', parameters: makeParameters() });
    expect(grid[0].type).not.toBe(ScreenShareSelfPanel);

    setScreenShareSelfPreview(false);
    grid = await prepopulateUserMedia({ name: 'me', parameters: makeParameters({ annotateScreenStream: true }) });
    expect(grid[0].type).not.toBe(ScreenShareSelfPanel);

    (Platform as any).OS = 'web';
    grid = await prepopulateUserMedia({ name: 'me', parameters: makeParameters() });
    expect(grid[0].type).not.toBe(ScreenShareSelfPanel);
  });
});
