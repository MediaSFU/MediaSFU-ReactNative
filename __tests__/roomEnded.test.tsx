jest.mock('react-native-picker-select', () => () => null);
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) },
}));
// The room is mounted without a phone: only its parts that need one are replaced. The real provider shows nothing until
// a phone has measured the screen.
jest.mock('react-native-safe-area-context', () => ({ SafeAreaProvider: ({ children }: any) => children, SafeAreaView: ({ children }: any) => children, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('reanimated-color-picker', () => ({ __esModule: true, default: () => null }), { virtual: true });
jest.mock('../src/methods/utils/webrtc/webrtc', () => ({
  registerGlobals: jest.fn(), RTCView: () => null, MediaStream: class { getTracks() { return []; } }, MediaStreamTrack: class {},
  mediaDevices: { getUserMedia: jest.fn(), enumerateDevices: jest.fn(async () => []) },
}));
jest.mock('react-native-status-bar-height', () => ({ getStatusBarHeight: () => 0 }));
jest.mock('react-native-permissions', () => ({ request: jest.fn(async () => 'granted'), check: jest.fn(async () => 'granted'), PERMISSIONS: { IOS: {}, ANDROID: {} }, RESULTS: { GRANTED: 'granted' } }));
jest.mock('react-native-sound', () => class {}, { virtual: true });
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }), { virtual: true });
jest.mock('@react-native-clipboard/clipboard', () => ({ __esModule: true, default: { setString: jest.fn() } }), { virtual: true });
import React from 'react';
import { act, create as render } from 'react-test-renderer';
import MediasfuGeneric from '../src/components/mediasfuComponents/MediasfuGeneric';

const create = { action: 'create', userName: 'Ava', duration: 15, capacity: 2, eventType: 'conference' };
const join = { action: 'join', userName: 'Ava', meetingID: 'p12345678' };

/** Leaves the room and says how often the first page started again, and what it was given. */
const leave = async (props: any) => {
  let latest: any;
  const starts: any[] = [];
  const Start = () => { React.useEffect(() => { starts.push(1); }, []); return null; };
  const Room = MediasfuGeneric as any;
  let tree: any;
  await act(async () => {
    tree = render(<Room
      useLocalUIMode returnUI={false} connectMediaSFU={false} PrejoinPage={Start}
      sourceParameters={{}} updateSourceParameters={(bag: any) => { latest = bag; }} {...props}
    />);
  });
  expect(latest?.updateValidated).toBeInstanceOf(Function);
  expect(starts).toHaveLength(0);
  const pause = () => act(async () => { await new Promise((r) => setTimeout(r, 60)); });
  await act(async () => { latest.updateValidated(false); });
  await pause();
  await act(async () => { latest.updateValidated(false); });
  await pause();
  await act(async () => { tree.unmount(); });
  return starts;
};

test('never creates another room by itself', async () => {
  expect(await leave({ noUIPreJoinOptions: create })).toHaveLength(0);
});
test('an app that listens for the end is told once and decides itself', async () => {
  const ended = jest.fn();
  expect(await leave({ noUIPreJoinOptions: join, onRoomEnded: ended })).toHaveLength(0);
  expect(ended).toHaveBeenCalledTimes(1);
});
test('an app that only joins comes back in, as before', async () => {
  expect(await leave({ noUIPreJoinOptions: join })).toHaveLength(1);
});

// The room still has short timers of its own; they end before the test page does.
afterAll(() => new Promise((resolve) => { setTimeout(resolve, 2500); }));
