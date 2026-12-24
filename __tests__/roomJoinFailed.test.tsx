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
let mockAnswer: () => Promise<unknown>;
jest.mock('../src/ProducerClient/producerClientEmits/joinRoomClient', () => ({ joinRoomClient: () => mockAnswer() }));
import React from 'react';
import { act, create as render } from 'react-test-renderer';
import MediasfuBroadcast from '../src/components/mediasfuComponents/MediasfuBroadcast';
import MediasfuChat from '../src/components/mediasfuComponents/MediasfuChat';
import MediasfuConference from '../src/components/mediasfuComponents/MediasfuConference';
import MediasfuGeneric from '../src/components/mediasfuComponents/MediasfuGeneric';
import MediasfuWebinar from '../src/components/mediasfuComponents/MediasfuWebinar';
import ModernMediasfuGeneric from '../src/components_modern/mediasfu_components/ModernMediasfuGeneric';

jest.setTimeout(60000);
const NO_ANSWER = 'Failed to join the room. Please check your connection and try again.';
const pause = (ms: number) => act(async () => { await new Promise((r) => { setTimeout(r, ms); }); });
const line = () => ({ id: 'a', connected: true, on: jest.fn(), off: jest.fn(), emit: jest.fn(), disconnect: jest.fn(), removeAllListeners: jest.fn() });
const create = { action: 'create', userName: 'ava', duration: 30, capacity: 2, eventType: 'conference' };
const join = { action: 'join', meetingID: 'p12345678', userName: 'ava' };
const enter = (parameters: any, socket: any) => {
  parameters.updateSocket(socket); parameters.updateApiUserName('p12345678'); parameters.updateApiToken('a'.repeat(64));
  parameters.updateLink('https://media.mediasfu.com'); parameters.updateRoomName('p12345678'); parameters.updateMember('ava');
  parameters.updateValidated(true);
};
let quiet: jest.SpyInstance[];
beforeEach(() => { quiet = (['log', 'error', 'warn'] as const).map((name) => jest.spyOn(console, name).mockImplementation(() => undefined)); });
afterEach(() => quiet.forEach((spy) => spy.mockRestore()));

/** Stands in for the join page: the server gave a room, so it opens the room. Every start is one request, and with `create` one bill. */
const run = async (Room: React.ComponentType<any>, props: any) => {
  let starts = 0; const socket = line(); let bag: any;
  const Start = ({ parameters }: any) => {
    React.useEffect(() => { starts += 1; if (starts < 4) enter(parameters, socket); }, []);
    return null;
  };
  const told = jest.fn(); const ended = jest.fn(); let tree: any;
  await act(async () => {
    tree = render(<Room returnUI={false} PrejoinPage={Start} sourceParameters={{}} updateSourceParameters={(next: any) => { bag = next; }}
      onPreJoinError={told} onRoomEnded={ended} {...props} />);
  });
  await pause(1400);
  await act(async () => { bag.updateRoomName(''); }); // ends the clock of a room that goes on
  await act(async () => tree.unmount());
  return { starts, ended: ended.mock.calls.length, problems: told.mock.calls.map(([problem]) => problem), closed: socket.disconnect.mock.calls.length > 0 };
};

describe.each([
  ['modern', ModernMediasfuGeneric], ['generic', MediasfuGeneric], ['conference', MediasfuConference],
  ['webinar', MediasfuWebinar], ['broadcast', MediasfuBroadcast], ['chat', MediasfuChat],
] as Array<[string, React.ComponentType<any>]>)('%s room: the media server does not let the person in', (_name, Room) => {
  test.each([
    ['refuses', create, () => Promise.resolve({ success: false, reason: 'The room is full.' }), 'The room is full.'],
    ['does not answer', create, () => Promise.reject(new Error(NO_ANSWER)), NO_ANSWER],
    ['does not answer', join, () => Promise.reject(new Error(NO_ANSWER)), NO_ANSWER],
    ['answers with something broken', create, () => Promise.reject(new TypeError('Cannot read properties of undefined')), 'Failed to join the room. Please check your connection and try again.'],
    ['finds a wrong value', create, () => Promise.reject({ success: false, reason: 'Invalid roomName' }), 'Invalid roomName'],
  ] as Array<[string, any, () => Promise<unknown>, string]>)('%s: told once, no second start, not the end of a call', async (_how, noUIPreJoinOptions, answer, message) => {
    mockAnswer = answer;
    expect(await run(Room, { noUIPreJoinOptions })).toEqual({ starts: 1, ended: 0, problems: [{ action: 'join', message }], closed: true });
  });

  test('an app that does not listen keeps what it had: no start again, the connection stays', async () => {
    mockAnswer = () => new Promise(() => undefined);
    expect(await run(Room, { noUIPreJoinOptions: join, onPreJoinError: undefined, onRoomEnded: undefined })).toEqual({ starts: 1, ended: 0, problems: [], closed: false });
  });
});

describe('the app takes the room off the screen', () => {
  const stay = async (props: any, { Around = React.Fragment as any, late = false, never = false, open = true, track = 'updateLocalStreamAudio' } = {}) => {
    mockAnswer = () => new Promise(() => undefined);
    const socket = { ...line(), connected: open }; const media = { socket: line(), local: line() }; const stop = jest.fn(); const transport = { close: jest.fn() }; const producer = { close: jest.fn() };
    const ended = jest.fn(); let given: any; let bag: any; let tree: any;
    const Start = ({ parameters }: any) => {
      React.useEffect(() => { given = parameters; if (!late && !never) enter(parameters, socket); }, []);
      return null;
    };
    await act(async () => {
      tree = render(<Around><ModernMediasfuGeneric returnUI={false} PrejoinPage={Start as never} noUIPreJoinOptions={join as never} onRoomEnded={ended}
        sourceParameters={{}} updateSourceParameters={(next: any) => { bag = next; }} {...props} /></Around>);
    });
    await pause(80);
    const stream = { getTracks: () => [{ stop }], getAudioTracks: () => [], getVideoTracks: () => [] };
    if (!late && !never) await act(async () => {
      if (props.useLocalUIMode) bag.updateSocket(socket); // the demo mode has no first page
      bag[track](stream); bag.updateProducerTransport(transport); bag.updateAudioProducer(producer); bag.updateLocalSocket?.(media.local);
      bag.updateConsume_sockets([{ '1.2.3.4': media.socket }]); bag.updateConsumerTransports([{ consumerTransport: transport, consumer: {} }]);
    });
    expect(socket.disconnect).toHaveBeenCalledTimes(0);
    expect(stop).toHaveBeenCalledTimes(0);
    await act(async () => tree.unmount());
    if (late) given.updateSocket(socket);
    await pause(20);
    const at = { told: socket.emit.mock.calls.filter(([event]: any) => event === 'disconnectUser').map(([, data]: any) => data), gone: socket.disconnect.mock.calls.length, silent: stop.mock.calls.length, media: media.socket.disconnect.mock.calls.length, transports: transport.close.mock.calls.length, producers: producer.close.mock.calls.length };
    await pause(700);
    return { ...at, ended: ended.mock.calls.length, bag, stream, stop, socket };
  };
  const purpose = { member: 'ava', roomName: 'p12345678', ban: false, endRoomOnHostExit: false };
  const left = { told: [purpose], gone: 1, silent: 1, media: 1, transports: 2, producers: 1, ended: 0 };

  test.each([['', React.Fragment], [' in StrictMode', React.StrictMode]] as Array<[string, any]>)('with leaveOnUnmount%s: microphone, transports and connections stop at once, and onRoomEnded stays silent', async (_n, Around) => {
    expect(await stay({ leaveOnUnmount: true }, { Around })).toMatchObject(left);
  });
  test('the camera, too', async () => {
    expect(await stay({ leaveOnUnmount: true }, { track: 'updateLocalStreamVideo' })).toMatchObject(left);
  });
  test('the server hears of it once, before the connection closes, and a host does not end the room', async () => {
    const { told, socket } = await stay({ leaveOnUnmount: true });
    expect(told).toHaveLength(1);
    expect(told[0].endRoomOnHostExit).toBe(false);
    const said = socket.emit.mock.calls.findIndex(([event]: any) => event === 'disconnectUser');
    expect(socket.emit.mock.invocationCallOrder[said]).toBeLessThan(socket.disconnect.mock.invocationCallOrder[0]);
  });
  test('its listeners go before the connection does, so nothing answers to it', async () => {
    const { socket } = await stay({ leaveOnUnmount: true });
    expect(socket.removeAllListeners.mock.invocationCallOrder[0]).toBeLessThan(socket.disconnect.mock.invocationCallOrder[0]);
  });
  test('a connection that arrives afterwards is closed', async () => {
    expect(await stay({ leaveOnUnmount: true }, { late: true })).toMatchObject({ told: [], gone: 1 });
  });
  test('a microphone that arrives afterwards is stopped', async () => {
    const { bag, stream, stop } = await stay({ leaveOnUnmount: true });
    stop.mockClear();
    bag.updateLocalStreamAudio(stream);
    expect(stop).toHaveBeenCalled();
  });
  test('while the connection is lost and being made again: everything stops, and the socket is told not to come back', async () => {
    expect(await stay({ leaveOnUnmount: true }, { open: false })).toMatchObject({ ...left, told: [] });
  });
  test('before there is a connection nothing happens', async () => {
    const { gone, silent, ended } = await stay({ leaveOnUnmount: true }, { never: true });
    expect({ gone, silent, ended }).toEqual({ gone: 0, silent: 0, ended: 0 });
  });
  test('in the demo mode nothing is closed', async () => {
    expect(await stay({ leaveOnUnmount: true, useLocalUIMode: true })).toMatchObject({ gone: 0, silent: 0 });
  });
  test('without it the call goes on, as before', async () => {
    const { bag, ...rest } = await stay({});
    expect(rest).toMatchObject({ told: [], gone: 0, silent: 0, media: 0, transports: 0, producers: 0, ended: 0 });
    bag.updateRoomName(''); // ends the clock of this room
  });
});

// The room still has short timers of its own; they end before the test page does.
afterAll(() => new Promise((resolve) => { setTimeout(resolve, 2500); }));
