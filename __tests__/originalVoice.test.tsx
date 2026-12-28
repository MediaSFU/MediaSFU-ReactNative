// A speaker's own voice is held back only while this listener hears a translated voice in its place.
jest.mock('../src/methods/utils/webrtc/webrtc', () => ({ RTCView: () => null, MediaStream: class {}, mediaDevices: {}, registerGlobals: jest.fn() }));
import React from 'react';
import { act, create } from 'react-test-renderer';
import { RTCView } from '../src/methods/utils/webrtc/webrtc';
import { resumeOriginalProducer, stopConsumingTranslation } from '../src/consumers/translationConsumerSwitch';

const players: Array<[string, () => any]> = [
  ['base', () => require('../src/methods/utils/MiniAudioPlayer/MiniAudioPlayer.tsx').default],
  ['Android', () => require('../src/methods/utils/MiniAudioPlayer/MiniAudioPlayer.android.tsx').default],
  ['iOS', () => require('../src/methods/utils/MiniAudioPlayer/MiniAudioPlayer.ios.tsx').default],
  ['web', () => require('../src/methods/utils/MiniAudioPlayer/MiniAudioPlayer.web.tsx').default],
];

const sound = (producerId: string, sent: string[]) => {
  const consumer: any = { kind: 'audio', paused: false, closed: false, track: { enabled: true }, rtpReceiver: { getStats: async () => new Map() } };
  Object.assign(consumer, { pause() { consumer.paused = true; }, resume() { consumer.paused = false; }, close() { consumer.closed = true; } });
  return { producerId, consumer, serverConsumerTransportId: `t-${producerId}`, consumerTransport: { close() {} }, socket_: { emit: (event: string, _data: any, answer?: any) => { sent.push(`${event} ${producerId}`); answer?.({ resumed: true }); } } };
};

/** Ama speaks and her translation is on. `voice`: her French voice has arrived. `key`: her name, or an id of her own. */
const room = (voice: boolean, key = 'Ama') => {
  const sent: string[] = [];
  const live: any = {
    participants: [{ id: 'ama-id', name: 'Ama', audioID: 'ama-own', muted: false, videoID: '', islevel: '1' }], member: 'Me', islevel: '1', eventType: 'conference', meetingDisplayType: 'media',
    consumerTransports: [sound('ama-own', sent), ...(voice ? [sound('ama-fr', sent)] : [])],
    speakerTranslationStates: new Map([[key, { speakerId: key, speakerName: 'Ama', originalProducerId: 'ama-own', enabled: true, outputLanguage: 'fr' }]]),
    translationProducerMap: voice ? { 'ama-own': { fr: 'ama-fr' } } : {}, activeTranslationProducerIds: new Set(voice ? ['ama-fr'] : []),
    listenerTranslationPreferences: { perSpeaker: new Map(), globalLanguage: null }, listenerTranslationOverrides: new Map(),
    breakOutRoomStarted: false, breakOutRoomEnded: false, limitedBreakRoom: [], shared: false, shareScreenStarted: false, dispActiveNames: [], adminNameStream: '', activeSounds: [], autoWave: true,
    paginatedStreams: [[]], currentUserPage: 0, audioDecibels: [], updateAudioDecibels() {}, updateActiveSounds() {}, updateParticipantAudioDecibels() {}, reUpdateInter: async () => {},
    updateConsumerTransports: (next: any) => { live.consumerTransports = next; },
  };
  live.getUpdatedAllParams = () => live;
  return { live, sent, of: (id: string) => live.consumerTransports.find((one: any) => one.producerId === id)?.consumer };
};

describe.each(players)('%s player', (_name, load) => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const mount = async (live: any) => {
    const Player = load(); const own = live.consumerTransports[0].consumer; let tree: any;
    await act(async () => { tree = create(<Player stream={{ toURL: () => 'x', getAudioTracks: () => [] } as any} remoteProducerId="ama-own" consumer={own} parameters={live} />); });
    /** The player looks every two seconds. */
    const heard = async () => { await act(async () => { jest.advanceTimersByTime(2100); }); return tree.root.findAllByType(RTCView as any).length > 0; };
    return { heard, leave: () => act(async () => { tree.unmount(); }) };
  };

  test.each(['Ama', 'ama-id'])('captions only: no translated voice comes, so the speaker is heard in their own (%s)', async (key) => {
    const { live } = room(false, key); const player = await mount(live);
    expect(await player.heard()).toBe(true);
    await player.leave();
  });

  test('the translated voice plays: the original is silent', async () => {
    const { live } = room(true); const player = await mount(live);
    expect(await player.heard()).toBe(false);
    await player.leave();
  });

  test('a translated voice that is paused or gone replaces nothing', async () => {
    const { live, of } = room(true); const player = await mount(live);
    expect(await player.heard()).toBe(false);
    of('ama-fr').paused = true;
    expect(await player.heard()).toBe(true);
    Object.assign(of('ama-fr'), { paused: false, closed: true });
    expect(await player.heard()).toBe(true);
    await player.leave();
  });

  test('I chose the original: it stays, also while a voice is open', async () => {
    const { live } = room(true); live.listenerTranslationPreferences.perSpeaker.set('Ama', { speakerId: 'Ama', wantOriginal: true, language: null });
    const player = await mount(live);
    expect(await player.heard()).toBe(true);
    await player.leave();
  });

  test('the speaker turns translation off: the voice ends and the original comes back', async () => {
    const { live, sent, of } = room(true); of('ama-own').pause();
    const player = await mount(live);
    expect(await player.heard()).toBe(false);
    const voice = of('ama-fr');
    await act(async () => {
      await stopConsumingTranslation({ speakerId: 'Ama', language: 'fr', translationProducerMap: live.translationProducerMap, parameters: live } as any);
      await resumeOriginalProducer({ originalProducerId: 'ama-own', speakerId: 'Ama', parameters: live } as any);
    });
    live.speakerTranslationStates.delete('Ama'); live.translationProducerMap = {}; live.activeTranslationProducerIds.clear();
    expect(await player.heard()).toBe(true);
    expect(sent).toContain('consumer-resume ama-own');
    expect(of('ama-own').paused).toBe(false);
    expect(voice.closed || voice.paused).toBe(true);
    await player.leave();
  });
});
