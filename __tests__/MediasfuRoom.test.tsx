jest.mock('react-native-picker-select', () => () => null);
jest.mock('../src/methods/utils/webrtc/webrtc', () => ({ RTCView: () => null, registerGlobals: () => undefined, mediaDevices: {}, MediaStream: class {}, MediaStreamTrack: class {} }));
// The card inside ours has a wave that never stops moving, and a test page that would never end. Only what we draw around it counts here.
jest.mock('../src/components/displayComponents/VideoCard', () => ({
  __esModule: true,
  default: ({ customStyle, renderContent }: any) => { const { View } = jest.requireActual('react-native'); return <View style={customStyle}>{renderContent({ defaultContent: null, dimensions: {} })}</View>; },
}));
const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => { mockStore.set(key, value); }),
    removeItem: jest.fn(async (key: string) => { mockStore.delete(key); }),
  },
}));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaProvider: ({ children }: any) => children, SafeAreaView: ({ children }: any) => children, useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }) }));
// The room itself is replaced: here only what MediasfuRoom gives it, and what it shows before and after, counts.
let mockGiven: any;
jest.mock('../src/components_modern/mediasfu_components/ModernMediasfuGeneric', () => ({
  __esModule: true,
  default: (props: any) => {
    mockGiven = props;
    const Page = props.PrejoinPage;
    return Page ? <Page parameters={{}} credentials={{ apiUserName: '', apiKey: '' }} /> : null;
  },
}));
let mockPages: any[] = [];
jest.mock('../src/components/miscComponents/PreJoinPage', () => ({
  __esModule: true,
  default: (props: any) => { mockPages.push(props); return null; },
}));
import { readFileSync } from 'fs';
import { join } from 'path';
import React from 'react';
import { Platform, Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { resetDeveloperHints } from 'mediasfu-shared';
import { modernDarkColors, modernLightColors } from '../src/components_modern/core/modernTheme';
import { getModalBodyTheme } from '../src/components_modern/core/modalBodyTheme';
import { applyRoomColors, contrast, paint, paintStyles, releaseRoomColors, speakingColor } from '../src/components_modern/core/roomColors';
import { RoomLookContext } from '../src/components_modern/core/roomLook';
import { ModernAudioCard } from '../src/components_modern/display_components/ModernAudioCard';
import { ModernMiniAudio } from '../src/components_modern/display_components/ModernMiniAudio';
import { ModernVideoCard } from '../src/components_modern/display_components/ModernVideoCard';
import { MediasfuRoom } from '../src/components_modern/mediasfu_components/MediasfuRoom';

jest.setTimeout(30000); // the first room loads every part of it
import {
  ROOM_PARTS, ROOM_PRESETS, checkRoomConfig, checkRoomServer, roomServerFunctions, withoutHidden,
} from '../src/components_modern/mediasfu_components/roomConfig';

const answers: Array<(init?: any) => unknown> = [];
const asked: Array<{ url: string; init: any }> = [];
const reply = (status: number, body: unknown) => () => ({ ok: status < 300, status, json: async () => body });
const SERVER = 'https://app.test/api/mediasfu';

let tree: any;
const show = async (room: React.ReactElement) => { await act(async () => { tree = create(room); }); };
const text = () => tree.root.findAllByType(Text).map((node: any) => node.props.children).flat().join(' ');
const press = (label: string) => act(async () => { tree.root.findAll((node: any) => node.props.accessibilityLabel === label && node.props.onPress)[0].props.onPress(); });

beforeEach(() => {
  mockGiven = undefined; mockPages = []; answers.length = 0; asked.length = 0; mockStore.clear();
  (globalThis as any).fetch = async (url: string, init: any) => { asked.push({ url, init }); return answers.shift()!(init); };
});
afterEach(async () => { await act(async () => tree?.unmount()); tree = undefined; });

describe('MediasfuRoom', () => {
  test('with a name and a room it joins at once', async () => {
    await show(<MediasfuRoom server={SERVER} room="p12345678" name="ava" />);
    expect(text()).toContain('Joining the room');
    expect(mockPages[0].returnUI).toBe(false);
    expect(mockPages[0].noUIPreJoinOptions).toEqual({ action: 'join', meetingID: 'p12345678', userName: 'ava' });
  });

  test('without a room it creates one of the kind the preset says', async () => {
    await show(<MediasfuRoom server={SERVER} name="ava" preset="webinar" newRoom={{ duration: 30 }} />);
    expect(text()).toContain('Starting the room');
    expect(mockPages[0].noUIPreJoinOptions).toEqual({ action: 'create', userName: 'ava', duration: 30, capacity: 10, eventType: 'webinar' });
  });

  test('without a name it shows the form, filled with what is known', async () => {
    await show(<MediasfuRoom server={SERVER} room="p12345678" preset="broadcast" />);
    expect(mockPages[0].returnUI).toBe(true);
    expect(mockPages[0].renderForm).toBeInstanceOf(Function);
    expect(mockPages[0].prefill).toEqual({ meetingID: 'p12345678', eventType: 'broadcast' });
  });

  test('a refusal reaches the person and the app; nothing repeats by itself; Try again starts again', async () => {
    const errors: unknown[] = [];
    await show(<MediasfuRoom server={SERVER} room="p12345678" name="ava" onError={(e) => errors.push(e)} />);
    const error = { action: 'join' as const, message: 'Unable to join room. The room is full.', code: 'ROOM_FULL' };
    mockPages.splice(1);
    await act(async () => mockPages[0].onPreJoinError(error));
    expect(text()).toContain('You could not join the room');
    expect(text()).toContain('The room is full.');
    expect(text()).not.toContain('Unable to join room');
    expect(errors).toEqual([error]);
    expect(mockPages).toHaveLength(1);
    await press('Try again');
    expect(text()).toContain('Joining');
    expect(mockPages).toHaveLength(2);
  });

  test('after the call it says so, tells the app once, and never joins by itself', async () => {
    let ended = 0;
    await show(<MediasfuRoom server={SERVER} room="p12345678" name="ava" onEnded={() => { ended += 1; }} />);
    mockPages = [];
    await act(async () => mockGiven.onRoomEnded());
    expect(ended).toBe(1);
    expect(text()).toContain('You left the room');
    expect(mockPages).toHaveLength(0);
    await press('Join again');
    expect(mockPages[0].noUIPreJoinOptions.action).toBe('join');
  });

  test('preset and config are put together, and other options pass through', async () => {
    const uiOverrides = { menuModal: { render: () => null } } as never;
    const logo = 7; // what require('./logo.png') gives in an app
    await show(<MediasfuRoom server={SERVER} name="ava" preset="audio" config={{ hide: ['chat'], logo }} uiOverrides={uiOverrides} useSeed />);
    expect(mockGiven.config.hide).toEqual(expect.arrayContaining(['camera', 'screenShare', 'chat']));
    expect(mockGiven.config.logo).toBe(7);
    expect(mockGiven.useSeed).toBe(true);
    expect(mockGiven.leaveOnUnmount).toBe(true);
    expect(mockGiven.uiOverrides.menuModal).toBe((uiOverrides as any).menuModal);
    expect(JSON.stringify(mockGiven.config)).not.toMatch(/bitrate|price|capacity/i);
  });

  test('before the room neither the loading box nor a message lies over our page; in the room both show', async () => {
    await show(<MediasfuRoom server={SERVER} room="p12345678" name="ava" />);
    const { loadingModal, alert } = mockGiven.uiOverrides;
    expect(loadingModal.render({ isVisible: true })).toBeNull();
    expect(alert.render({ visible: true })).toBeNull();
    // After the call a lost connection is still told.
    await act(async () => mockGiven.onRoomEnded());
    expect(mockGiven.uiOverrides.alert.render({ visible: true })).not.toBeNull();
  });

  test('our page keeps clear of the notch and the home bar', async () => {
    await show(<MediasfuRoom server={SERVER} room="p12345678" name="ava" />);
    expect(JSON.stringify(tree.toJSON())).toMatch(/"paddingTop":71,"paddingBottom":58/);
  });
});

describe('roomServerFunctions', () => {
  const payload = { action: 'create', userName: 'ava', duration: 60, capacity: 10, eventType: 'conference' } as never;
  const ask = (functions = roomServerFunctions(`${SERVER}/`)) => functions.createMediaSFURoom({ payload, apiUserName: 'never', apiKey: 'sent' });

  test('calls the two routes of the guide and never sends a key', async () => {
    answers.push(reply(200, { success: true, data: { roomName: 'p1' } }), reply(200, { success: true, data: { roomName: 'p1' } }));
    const functions = roomServerFunctions(`${SERVER}/`);
    expect(await ask(functions)).toEqual({ success: true, data: { roomName: 'p1' } });
    await functions.joinMediaSFURoom({ payload: { action: 'join', meetingID: 'p1', userName: 'ben' }, apiUserName: 'never', apiKey: 'sent' } as never);
    expect(asked.map((a) => a.url)).toEqual([`${SERVER}/create-room`, `${SERVER}/join-room`]);
    expect(JSON.stringify(asked)).not.toMatch(/never|"sent"|Authorization/);
    expect(asked[1].init.headers['Idempotency-Key']).toBeUndefined();
  });

  test('a lost answer: the same key again, so ONE room; then a new key', async () => {
    const lost = () => { throw new TypeError('Network request failed'); };
    answers.push(lost, reply(502, null), reply(200, { success: true, data: { roomName: 'p1' } }), reply(200, { success: true, data: { roomName: 'p2' } }));
    expect(await ask()).toEqual({ success: false, data: { error: 'Your server did not answer.' } });
    expect((await ask()).success).toBe(false);
    expect((await ask()).success).toBe(true);
    await ask();
    const keys = asked.map((a) => a.init.headers['Idempotency-Key']);
    expect(keys[0]).toBeTruthy();
    expect(new Set(keys.slice(0, 3)).size).toBe(1);
    expect(keys[3]).not.toBe(keys[0]);
  });

  test("takes MediaSFU's own answer too, and says what went wrong", async () => {
    answers.push(reply(201, { roomName: 'p9', secret: 's' }), reply(402, { success: false, error: 'No credit', code: 'SIGN_CREDITS_REQUIRED' }), reply(404, null));
    expect(await ask()).toEqual({ success: true, data: { roomName: 'p9', secret: 's' } });
    expect((await ask()).data).toEqual({ error: 'No credit', status: 402, code: 'SIGN_CREDITS_REQUIRED' });
    expect((await ask()).data).toEqual({ error: `There is no ${SERVER}/create-room on your server.`, status: 404 });
  });

  test('a sign-in token is read at the time of each request', async () => {
    let token = 'one';
    const functions = roomServerFunctions({ url: SERVER, headers: () => ({ Authorization: `Bearer ${token}` }), credentials: 'include' });
    answers.push(reply(400, { error: 'x' }), reply(400, { error: 'x' }));
    await ask(functions); token = 'two'; await ask(functions);
    expect(asked.map((a) => a.init.headers.Authorization)).toEqual(['Bearer one', 'Bearer two']);
    expect(asked[0].init.credentials).toBe('include');
  });

  test('a server that never answers does not keep the person waiting', async () => {
    jest.useFakeTimers();
    try {
      answers.push((init) => new Promise((_, no) => { init.signal.addEventListener('abort', () => no(new Error('Aborted'))); }));
      const waiting = ask();
      await jest.advanceTimersByTimeAsync(31000);
      expect((await waiting).data).toEqual({ error: 'Your server did not answer.' });
    } finally { jest.useRealTimers(); }
  });
});

describe('hints', () => {
  const hints = (run: () => void) => {
    resetDeveloperHints();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    run();
    const said = warn.mock.calls.map((call) => call[0]).join('\n');
    warn.mockRestore();
    return said;
  };
  const on = (os: string, run: () => void) => { const was = Platform.OS; (Platform as any).OS = os; try { run(); } finally { (Platform as any).OS = was; } };

  test('an address that only works in a browser is named on a phone, and not on the web', () => {
    expect(hints(() => checkRoomServer('/api/mediasfu'))).toContain('full address');
    on('web', () => expect(hints(() => checkRoomServer('/api/mediasfu'))).toBe(''));
    on('android', () => {
      expect(hints(() => checkRoomServer('http://localhost:3000/api'))).toContain('10.0.2.2');
      expect(hints(() => checkRoomServer('http://10.0.2.2:3000/api'))).toBe('');
      expect(hints(() => checkRoomServer('https://localhost.example.com/api'))).toBe('');
    });
    on('ios', () => expect(hints(() => checkRoomServer('http://localhost:3000/api'))).toBe(''));
  });

  test('wrong names are pointed out', async () => {
    const said = hints(() => checkRoomConfig({ colours: {}, hide: ['screenshare'], colors: { accent: 'teal' }, logo: 'https://a.test/l.svg' } as never));
    expect(said).toContain('Did you mean `colors`?');
    expect(said).toContain('config.hide has no part `screenshare`');
    expect(said).toContain('#rrggbb');
    expect(said).toContain('SVG');
    expect(hints(() => checkRoomConfig({ hide: ['chat'], colors: { accent: '#0f766e' }, logo: 7 }))).toBe('');
  });
});

describe('config', () => {
  const all = () => JSON.stringify([modernLightColors, modernDarkColors, getModalBodyTheme(true), getModalBodyTheme(false), getModalBodyTheme()]);

  test('colors are mixed from two, and everything goes back without them', () => {
    const before = all();
    applyRoomColors({ accent: '#0f766e', background: '#06121a' });
    expect(modernDarkColors.accentFill).toBe('#0f766e');
    expect(modernDarkColors.roomBackground).toBe('#06121a');
    expect(modernLightColors.roomBackground).toBe('#eef5ff');
    expect(paint('rgba(15, 23, 42, 0.98)')).toBe('rgba(6, 18, 26, 0.98)');
    expect(paint('#7c3aed')).toBe('#0f766e');
    expect(all()).not.toMatch(/2563eb|60a5fa|37, 99, 235|96, 165, 250|59, 130, 246|7c3aed|8b5cf6/i);
    applyRoomColors({ accent: '#b45309' });
    expect(modernDarkColors.roomBackground).toBe('#0f172a');
    applyRoomColors({ accent: 'teal' });
    expect(all()).toBe(before);
    applyRoomColors();
    expect(all()).toBe(before);
  });

  test('text on your accent can be read, on a dark one and on a light one', () => {
    applyRoomColors({ accent: '#0f766e' });
    expect(modernDarkColors.onAccent).toBe('#ffffff');
    applyRoomColors({ accent: '#facc15' });
    expect(modernDarkColors.onAccent).toBe('#0f172a');
    // White text sits on some fixed buttons: there the light accent is taken darker.
    expect(paint('#7c3aed')).not.toBe('#facc15');
    applyRoomColors();
  });

  describe('the frame around the person who speaks', () => {
    afterEach(() => applyRoomColors());
    const near: Array<[string, boolean, string, string]> = [['dark', true, '#0a1c24', '#06121a'], ['light', false, '#fff3e0', '#fffaf3']];

    test.each(near)('stays clear to see in a %s room when your two colors are close', (_name, dark, accent, background) => {
      expect(contrast(accent, background)).toBeLessThan(3);
      applyRoomColors({ accent, background });
      const { accent: before, mediaTile } = dark ? modernDarkColors : modernLightColors;
      expect(contrast(before, background)).toBeLessThan(3);
      expect(contrast(speakingColor(dark), background)).toBeGreaterThanOrEqual(3);
      expect(contrast(speakingColor(dark), mediaTile)).toBeGreaterThanOrEqual(3);
    });

    test('is the accent itself when that is clear already', () => {
      expect([speakingColor(true), speakingColor(false)]).toEqual(['#60a5fa', '#2563eb']);
      applyRoomColors({ accent: '#0f766e', background: '#06121a' });
      expect(speakingColor(true)).toBe(modernDarkColors.accent);
    });

    test.each(near)('is what both cards draw in a %s room', async (_name, dark, accent, background) => {
      applyRoomColors({ accent, background });
      const person = { id: 'b', name: 'Ben', muted: false, videoID: 'v', audioID: 'a', islevel: '1' };
      const room: any = { audioDecibels: [{ name: 'Ben', averageLoudness: 200 }], participants: [person], islevel: '1', member: 'Ava' };
      const card: any = { name: 'Ben', participant: person, parameters: room, remoteProducerId: 'v', eventType: 'conference', videoStream: null };
      const line = `"backgroundColor":"${speakingColor(dark)}"`;
      const frames = async (Card: React.ComponentType<any>) => {
        await show(<RoomLookContext.Provider value={{ isDarkMode: dark }}><Card {...card} /></RoomLookContext.Provider>);
        const drawn = JSON.stringify(tree.toJSON());
        expect(drawn.split(line)).toHaveLength(5); // and the four bars of the voice
        await act(async () => tree.unmount()); tree = undefined;
        return drawn.split(`"borderColor":"${speakingColor(dark)}"`).length - 1;
      };
      expect(await frames(ModernVideoCard)).toBe(1);
      expect(await frames(ModernAudioCard)).toBe(2); // the card, and the ring around the picture
      const small = async () => { await show(<RoomLookContext.Provider value={{ isDarkMode: dark }}><ModernMiniAudio name="Ben" visible showWaveform={false} barColor="#123456" /></RoomLookContext.Provider>); const drawn = JSON.stringify(tree.toJSON()); await act(async () => tree.unmount()); tree = undefined; return drawn; };
      expect((await small()).split(line)).toHaveLength(10); // the nine bars of the small card
      applyRoomColors({ background }); // without an accent of yours they stay as they were
      expect((await small()).split('"backgroundColor":"#123456"')).toHaveLength(10);
    });
  });

  test('a room without colors gets our own sheet and strings back, untouched', () => {
    const sheet = { a: { backgroundColor: '#7c3aed', color: '#0f172a' } };
    expect(paintStyles(sheet)).toBe(sheet);
    expect(paint('#7c3aed')).toBe('#7c3aed');
    applyRoomColors({ accent: '#0f766e', background: '#06121a' });
    expect(paintStyles(sheet).a).toEqual({ backgroundColor: '#0f766e', color: '#0f172a' });
    expect(paintStyles(sheet)).toBe(paintStyles(sheet));
    applyRoomColors();
    expect(paintStyles(sheet)).toBe(sheet);
  });

  test('a room that goes away takes only its own colors with it', () => {
    const first = {}; const second = {};
    applyRoomColors({ accent: '#0f766e' }, first);
    applyRoomColors({ accent: '#b45309' }, second);
    releaseRoomColors(first);
    expect(modernDarkColors.accentFill).toBe('#b45309');
    releaseRoomColors(second);
    expect(modernDarkColors.accentFill).toBe('#60a5fa');
  });

  test('hiding takes out the named buttons only, and nothing hidden gives the same list', () => {
    const buttons = [{ part: 'camera' }, { part: 'chat' }, {}];
    expect(withoutHidden(buttons, ['camera'])).toEqual([{ part: 'chat' }, {}]);
    expect(withoutHidden(buttons, undefined)).toBe(buttons);
    expect(withoutHidden(buttons, [])).toBe(buttons);
    for (const preset of Object.values(ROOM_PRESETS)) preset.hide.forEach((part) => expect(ROOM_PARTS).toContain(part));
  });

  test('every part names a button of the room, and every named button is a part', () => {
    const source = readFileSync(join(__dirname, '../src/components/mediasfuComponents/MediasfuGeneric.tsx'), 'utf8');
    const used = new Set(Array.from(source.matchAll(/^\s+part: ['"](\w+)['"]/gm), (m) => m[1]));
    expect(Array.from(used).sort()).toEqual([...ROOM_PARTS].sort());
  });

  test('each name sits on the button that says so', () => {
    const source = readFileSync(join(__dirname, '../src/components/mediasfuComponents/MediasfuGeneric.tsx'), 'utf8').replace(/\r\n/g, '\n');
    const menu = source.slice(source.indexOf('const customMenuButtons'), source.indexOf('const controlBroadcastButtons'));
    const said = Array.from(menu.matchAll(/part: ['"](\w+)['"],\n\s+icon: [^\n]+\n\s+text: ['"]([^'"]+)['"]/g), (m) => [m[2], m[1]]);
    const names: Record<string, string> = {};
    said.forEach(([words, part]) => { names[words] = part; });
    expect(names).toEqual({
      Record: 'record', 'Event Settings': 'eventSettings', Requests: 'requests', Waiting: 'waiting', 'Co-host': 'coHost', 'Set Media': 'devices',
      Panelists: 'panelists', Permissions: 'permissions', Translation: 'translation', Whiteboard: 'whiteboard', Display: 'display', Poll: 'polls',
      'Breakout Rooms': 'breakoutRooms',
    });
    const bar = source.slice(source.indexOf('const controlBroadcastButtons'), source.indexOf('const renderSidebarContent'));
    const does: Array<[string, string]> = [['clickAudio', 'microphone'], ['clickVideo', 'camera'], ['switchVideoAlt', 'camera'], ['clickScreenShare', 'screenShare'], ['launchConfirmExit', 'leave'],
      ['launchParticipants', 'people'], ['launchMessages', 'chat'], ['launchMenuModal', 'menu']];
    const parts = bar.split(/\n\s+part: /).slice(1);
    does.forEach(([call, part]) => {
      const with_ = parts.filter((one) => new RegExp(`onPress: [\\s\\S]*?\\b${call}\\(`).test(one.split(/\n {4}\},\n/)[0]));
      expect(with_.length).toBeGreaterThan(0);
      with_.forEach((one) => expect(one.replace(/^['"](\w+)[\s\S]*$/, '$1')).toBe(part));
    });
  });
});
