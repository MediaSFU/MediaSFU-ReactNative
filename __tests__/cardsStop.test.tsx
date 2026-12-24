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
import { act, create } from 'react-test-renderer';
import AudioCard from '../src/components/displayComponents/AudioCard';
import MiniAudio from '../src/components/displayComponents/MiniAudio';
import MiniCardAudio from '../src/components/displayComponents/MiniCardAudio';
import VideoCard from '../src/components/displayComponents/VideoCard';
import { RoomLookContext } from '../src/components_modern/core/roomLook';
import { ModernAudioCard } from '../src/components_modern/display_components/ModernAudioCard';
import { ModernMiniAudio } from '../src/components_modern/display_components/ModernMiniAudio';
import { ModernVideoCard } from '../src/components_modern/display_components/ModernVideoCard';

jest.setTimeout(30000);
// Every animation asks for the next picture, and every clock is an interval: count both.
let pictures = 0; const clocks = new Set<any>(); const was = { raf: global.requestAnimationFrame, set: global.setInterval, clear: global.clearInterval };
beforeAll(() => {
  global.requestAnimationFrame = ((next: any) => { pictures += 1; return setTimeout(() => next(performance.now()), 5); }) as any;
  global.setInterval = ((...args: any[]) => { const id = (was.set as any)(...args); clocks.add(id); return id; }) as any;
  global.clearInterval = ((id: any) => { clocks.delete(id); was.clear(id); }) as any;
});
afterAll(() => { clocks.forEach((id) => was.clear(id)); global.requestAnimationFrame = was.raf; global.setInterval = was.set; global.clearInterval = was.clear; });
const wait = (ms: number) => act(async () => { await new Promise((r) => { setTimeout(r, ms); }); });
const moves = async () => { const before = pictures; await wait(120); return pictures - before; };

const person = { id: 'b', name: 'Ben', muted: false, videoOn: true, videoID: 'v', audioID: 'a', islevel: '1' };
const roomWith = (loudness: number): any => { const room: any = { audioDecibels: [{ name: 'Ben', averageLoudness: loudness }], participants: [person], islevel: '1', member: 'Ava', eventType: 'conference' }; room.getUpdatedAllParams = () => room; return room; };
const card = (room: any): any => ({ name: 'Ben', participant: person, parameters: room, remoteProducerId: 'v', eventType: 'conference', videoStream: null, visible: true, showWaveform: true });
const inRoom = (Card: any) => (props: any) => <RoomLookContext.Provider value={{ isDarkMode: true }}><Card {...props} /></RoomLookContext.Provider>;

/** The name and its wave are not drawn, as on one's own camera: then no bar ends the animation when the card goes away. */
const nameless = (Card: any) => (props: any) => <Card {...props} showInfo={false} />;

const all: Array<[string, React.ComponentType<any>]> = [
  ['VideoCard', VideoCard], ['AudioCard', AudioCard], ['MiniAudio', MiniAudio], ['MiniCardAudio', MiniCardAudio], ['ModernVideoCard', ModernVideoCard], ['ModernAudioCard', ModernAudioCard],
  ['ModernMiniAudio', ModernMiniAudio], ['ModernVideoCard with config', inRoom(ModernVideoCard)], ['ModernAudioCard with config', inRoom(ModernAudioCard)],
  ['VideoCard without a name', nameless(VideoCard)], ['AudioCard without a name', nameless(AudioCard)],
];
// Some start their wave at once, others with the first look at who speaks, after a second.
const leaving = all.reduce<Array<[string, number, React.ComponentType<any>]>>((list, [name, Card]) => [...list, [name, 300, Card], [name, 1150, Card]], []);
test.each(leaving)('%s, after %i ms: nothing of it runs on when it goes away while somebody speaks', async (_name, ms, Card) => {
  let tree: any;
  await act(async () => { tree = create(<Card {...card(roomWith(200))} />); });
  await wait(ms);
  const alive = (await moves()) + clocks.size;
  expect(alive).toBeGreaterThan(0);
  await act(async () => tree.unmount());
  expect(await moves()).toBe(0);
  expect(clocks.size).toBe(0);
});

test.each(all.filter(([name]) => /^(VideoCard|AudioCard|ModernVideoCard)$/.test(name)))('%s: the wave rests when the person stops speaking', async (_name, Card) => {
  const room = roomWith(200); let tree: any;
  await act(async () => { tree = create(<Card {...card(room)} />); });
  await wait(1150);
  expect(await moves()).toBeGreaterThan(0);
  room.audioDecibels[0].averageLoudness = 100;
  await wait(1100);
  expect(await moves()).toBe(0);
  await act(async () => tree.unmount());
});

test('where no wave is drawn, none is moved', async () => {
  let tree: any;
  await act(async () => { tree = create(<VideoCard {...card(roomWith(200))} showInfo={false} />); });
  await wait(1150);
  expect(await moves()).toBe(0);
  await act(async () => tree.unmount());
});
