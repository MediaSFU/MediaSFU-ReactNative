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
import { BackHandler, Platform, StyleSheet } from 'react-native';
import { act, create as render } from 'react-test-renderer';
import ModernMediasfuGeneric from '../src/components_modern/mediasfu_components/ModernMediasfuGeneric';
import { ROOM_PRESETS } from '../src/components_modern/mediasfu_components/roomConfig';
import { modernDarkColors } from '../src/components_modern/core/modernTheme';
import { useMediasfuRoom } from '../src/components_modern/mediasfu_components/useMediasfuRoom';

jest.setTimeout(60000);

// The real room, in its demo mode: no connection, no phone.
const people = ['Ava', 'Ben'].map((name, i) => ({ name, id: `p${i}`, audioID: `a${i}`, videoID: '', islevel: i ? '1' : '2', muted: false }));
let bag: any;
const demo = { sourceParameters: {}, updateSourceParameters: (now: any) => { bag = now; }, useLocalUIMode: true, useSeed: true, seedData: { member: 'Ava', host: 'Ava', eventType: 'conference', participants: people } } as any;
const pause = (ms = 60) => act(async () => { await new Promise((r) => { setTimeout(r, ms); }); });
let tree: any;
const show = async (element: React.ReactElement) => { await act(async () => { tree = render(element); }); await pause(); };
const labels = () => new Set<string>(tree.root.findAll((node: any) => typeof node.props.accessibilityLabel === 'string' && node.props.onPress).map((node: any) => node.props.accessibilityLabel));
const press = (label: string) => act(async () => { tree.root.findAll((node: any) => node.props.accessibilityLabel === label && node.props.onPress)[0].props.onPress(); });
const words = () => JSON.stringify(tree.toJSON());
/** Out of the room first: its clock stops with the call, not with the screen. */
const close = async () => {
  await act(async () => { bag?.updateValidated(false); });
  await pause();
  await act(async () => tree?.unmount());
  tree = undefined; bag = undefined;
};
afterEach(close);

test('hidden buttons are gone from the bar and the menu, the others stay', async () => {
  await show(<ModernMediasfuGeneric {...demo} config={{ hide: ['screenShare', 'chat', 'record', 'polls', 'theme', 'invite'] }} />);
  expect(Array.from(labels())).toEqual(expect.arrayContaining(['Unmute', 'Video On', 'End', 'People', 'Menu']));
  expect(labels().has('Chat')).toBe(false);
  expect(labels().has('Share Screen')).toBe(false);
  await press('Menu'); await pause();
  expect(words()).toContain('Event Settings');
  expect(words()).not.toMatch(/"Record"|"Poll"|"Light Mode"|Share this event/);
});

test('the call preset leaves out what a call does not need, and only that', async () => {
  await show(<ModernMediasfuGeneric {...demo} config={{ hide: ROOM_PRESETS.call.hide }} />);
  await press('Menu'); await pause();
  for (const there of ['Requests', 'Waiting', 'Set Media', 'Display', 'Light Mode']) expect(words()).toContain(`"${there}"`);
  for (const gone of ['Record', 'Poll', 'Whiteboard', 'Breakout Rooms', 'Panelists', 'Permissions', 'Co-host', 'Event Settings']) expect(words()).not.toContain(`"${gone}"`);
});

test('without config nothing is hidden and the palette is not touched', async () => {
  const before = JSON.stringify(modernDarkColors);
  await show(<ModernMediasfuGeneric {...demo} />);
  expect(labels().has('Chat')).toBe(true);
  expect(JSON.stringify(modernDarkColors)).toBe(before);
  await press('Menu'); await pause();
  expect(words()).toMatch(/"Light Mode"/);
  expect(words()).toContain('Share this event');
});

test('your colors are in the room while it is there, and gone with it', async () => {
  await show(<ModernMediasfuGeneric {...demo} config={{ colors: { accent: '#0f766e', background: '#06121a' } }} />);
  expect(modernDarkColors.roomBackground).toBe('#06121a');
  expect(words()).toMatch(/6, 18, 26|#06121a/);
  await close();
  expect(modernDarkColors.roomBackground).toBe('#0f172a');
});

test('the light theme starts light', async () => {
  await show(<ModernMediasfuGeneric {...demo} config={{ theme: 'light' }} />);
  await press('Menu'); await pause();
  expect(words()).toContain('"Dark Mode"');
});

test("Android's back button closes what is open, then asks before leaving", async () => {
  const was = Platform.OS; (Platform as any).OS = 'android';
  let back: () => boolean = () => false;
  const listen = jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((name: string, run: () => boolean) => { if (name === 'hardwareBackPress') back = run; return { remove: () => { back = () => false; } }; }) as any);
  try {
    await show(<ModernMediasfuGeneric {...demo} config={{ hide: [] }} />);
    await press('Menu'); await pause();
    expect(words()).toContain('Quick actions');
    let handled: boolean[] = [];
    await act(async () => { handled.push(back()); }); await pause();
    expect(words()).not.toContain('Quick actions');
    expect(words()).not.toContain('End for everyone');
    await act(async () => { handled.push(back()); }); await pause();
    expect(words()).toContain('End for everyone');
    expect(handled).toEqual([true, true]);
  } finally { (Platform as any).OS = was; listen.mockRestore(); }
});

/** A first page that opens the room at once, as after an answer of the server; the media server then refuses. */
const refused = async (Room: (props: any) => React.ReactElement, props: any = {}) => {
  let starts = 0;
  const socket: any = { id: 's1', on: jest.fn(), off: jest.fn(), disconnect: jest.fn(), emit: (_name: string, _data: any, answer: any) => answer?.({ rtpCapabilities: null, banned: true }) };
  const First = ({ parameters }: any) => {
    React.useEffect(() => {
      starts += 1;
      parameters.updateSocket(socket); parameters.updateApiUserName('p12345678'); parameters.updateApiToken('a'.repeat(64));
      parameters.updateLink('https://media.mediasfu.com'); parameters.updateRoomName('p12345678'); parameters.updateMember('Ava');
      parameters.updateValidated(true);
    }, []);
    return null;
  };
  const quiet = [jest.spyOn(console, 'log'), jest.spyOn(console, 'error')].map((spy) => spy.mockImplementation(() => undefined));
  await show(<Room PrejoinPage={First} {...props} />);
  await pause(900);
  quiet.forEach((spy) => spy.mockRestore());
  return { starts, socket };
};

test('a join the media server refuses is an error, not the end of a call, and nothing starts again', async () => {
  const told = jest.fn(); const ended = jest.fn();
  const { starts, socket } = await refused((props) => <ModernMediasfuGeneric {...props} />, {
    returnUI: false, onPreJoinError: told, onRoomEnded: ended, noUIPreJoinOptions: { action: 'create', userName: 'Ava', duration: 15, capacity: 2, eventType: 'conference' },
  });
  expect(told).toHaveBeenCalledTimes(1);
  expect(told).toHaveBeenCalledWith({ action: 'join', message: 'Failed to join the room. Please check your connection and try again.' });
  expect(ended).toHaveBeenCalledTimes(0);
  expect(starts).toBe(1);
  expect(socket.disconnect).toHaveBeenCalled();
});

test('own screens: a refusal is in the hook, nothing repeats, retry starts once more', async () => {
  const asked: string[] = []; let room: any;
  (globalThis as any).fetch = async (url: string) => { asked.push(url); return { ok: false, status: 403, json: async () => ({ success: false, error: 'The room is full.', code: 'ROOM_FULL' }) }; };
  let leaves: unknown;
  const Own = () => { room = useMediasfuRoom({ name: 'ava', room: 'p12345678', server: 'https://app.test/api' }); leaves ??= room.engine.props.children[0].props.leaveOnUnmount; return room.engine; };
  await act(async () => { tree = render(<Own />); });
  await pause(260);
  expect(leaves).toBe(true);
  expect(room.error).toEqual({ action: 'join', message: 'Unable to join room. The room is full.', code: 'ROOM_FULL', status: 403 });
  expect(room.people).toHaveLength(0);
  expect(room.ended).toBe(false);
  expect(asked).toEqual(['https://app.test/api/join-room']);
  await act(async () => room.retry()); await pause(200);
  expect(asked).toHaveLength(2);
  const engine = StyleSheet.flatten(room.engine.props.style);
  expect(engine).toMatchObject({ position: 'absolute', width: 1, height: 1, opacity: 0 });
});

// The room still has short timers of its own; they end before the test page does.
afterAll(() => new Promise((resolve) => { setTimeout(resolve, 2500); }));
