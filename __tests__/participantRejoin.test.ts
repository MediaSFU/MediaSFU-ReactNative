/**
 * Participant rejoin (participant-rejoin-v1). Spec: DSFU2/docs/sdk-parity/README.md §10.4.
 * The runtime lives in mediasfu-shared (tested there); this checks the React Native wiring: the Alert dialog with
 * "Use this one", AsyncStorage-backed credentials, the quiet disconnect and the listener in every room component.
 */
import fs from 'fs';
import path from 'path';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  sessionReplaced,
  wasSessionReplaced,
  readRejoinCredential,
  readRejoinCredentialAsync,
  setRejoinCredentialStorage,
  SESSION_REPLACED_MESSAGE,
} from '../src/producers/socketReceiveMethods/sessionReplaced';
import { joinRoomOnMediaSFU } from '../src/methods/utils/joinRoomOnMediaSFU';
import { createRoomOnMediaSFU } from '../src/methods/utils/createRoomOnMediaSFU';
import { disconnect } from '../src/producers/socketReceiveMethods/disconnect';
import { joinRoom } from '../src/producers/producerEmits/joinRoom';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const apiUserName = 'sampleusr';
const apiKey = 'a'.repeat(64);
const secretA = 'b'.repeat(64);
const secretB = 'c'.repeat(64);
const ok = (body: Record<string, unknown>) => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) });
const refused = (error: string) => ({ ok: false, status: 400, json: async () => ({ error }), text: async () => JSON.stringify({ error }) });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('participant rejoin (participant-rejoin-v1)', () => {
  let fetchMock: jest.Mock;

  beforeEach(async () => {
    await AsyncStorage.clear();
    fetchMock = jest.fn();
    (global as unknown as { fetch: jest.Mock }).fetch = fetchMock;
  });

  test('session-replaced shows the Alert with "Use this one"; the following disconnect stays quiet', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const showAlert = jest.fn();
    const useThisOne = jest.fn();
    await sessionReplaced({ data: { reason: 'joined-elsewhere' }, showAlert, useThisOne });
    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[0][0]).toBe(SESSION_REPLACED_MESSAGE);
    expect(useThisOne).not.toHaveBeenCalled();
    expect(wasSessionReplaced()).toBe(true);

    await disconnect({ showAlert, onWeb: false });
    expect(showAlert).not.toHaveBeenCalled();

    const buttons = alertSpy.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === 'Use this one')?.onPress?.();
    expect(useThisOne).toHaveBeenCalledTimes(1);
    expect(wasSessionReplaced()).toBe(false);

    await disconnect({ showAlert, onWeb: false });
    expect(showAlert).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
  });

  test('a join is kept in AsyncStorage and the next join proves it with rejoinSecret', async () => {
    fetchMock.mockResolvedValueOnce(ok({ roomName: 'room123', userName: 'guest01', secret: secretA, link: 'https://sp1.mediasfu.com', success: true }));
    await joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 'room123', userName: 'guest01' }, apiUserName, apiKey });
    await flush();
    expect(await AsyncStorage.getItem('mediasfu:rejoin:room123:guest01')).toContain(secretA);

    // A restart: only AsyncStorage remains.
    setRejoinCredentialStorage(AsyncStorage);
    expect(readRejoinCredential('room123', 'guest01')).toBeNull();
    expect((await readRejoinCredentialAsync('room123', 'guest01'))?.secret).toBe(secretA);

    fetchMock.mockResolvedValueOnce(ok({ roomName: 'room123', userName: 'guest01', secret: secretB, success: true }));
    await joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 'room123', userName: 'guest01' }, apiUserName, apiKey });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).rejoinSecret).toBeUndefined();
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).rejoinSecret).toBe(secretA);
  });

  test('"Name is already taken" falls back to the stored credential; other refusals do not', async () => {
    fetchMock.mockResolvedValueOnce(ok({ roomName: 'room123', userName: 'guest01', secret: secretA, link: 'https://sp1.mediasfu.com', success: true }));
    await joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 'room123', userName: 'guest01' }, apiUserName, apiKey });
    fetchMock.mockResolvedValueOnce(refused('Name is already taken.'));
    const reused = await joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 'room123', userName: 'guest01' }, apiUserName, apiKey });
    expect(reused.success).toBe(true);
    expect((reused.data as { secret: string }).secret).toBe(secretA);
    fetchMock.mockResolvedValueOnce(refused('You are banned from this meeting.'));
    const banned = await joinRoomOnMediaSFU({ payload: { action: 'join', meetingID: 'room123', userName: 'guest01' }, apiUserName, apiKey });
    expect(banned.success).toBe(false);
  });

  test('a created room remembers the host credential', async () => {
    fetchMock.mockResolvedValueOnce(ok({ roomName: 'room777', secret: secretA, link: 'https://sp1.mediasfu.com', success: true }));
    await createRoomOnMediaSFU({ payload: { action: 'create', duration: 30, capacity: 4, userName: 'host01' }, apiUserName, apiKey });
    expect((await readRejoinCredentialAsync('room777', 'host01'))?.secret).toBe(secretA);
  });

  test('a join refused with sessionReplaced rejects with the same sentence and sends no sessionSeq', async () => {
    const emitted: Record<string, unknown>[] = [];
    const socket = {
      emit: (_event: string, payload: Record<string, unknown>, ack: (data: unknown) => void) => {
        emitted.push(payload);
        ack({ success: false, sessionReplaced: true, reason: 'session-replaced', rtpCapabilities: null });
      },
    };
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    await expect(joinRoom({ socket: socket as never, roomName: 's1234567', islevel: '1', member: 'guest01', sec: secretA, apiUserName }))
      .rejects.toThrow(SESSION_REPLACED_MESSAGE);
    log.mockRestore();
    expect('sessionSeq' in emitted[0]).toBe(false);
  });

  test('every room component listens for session-replaced and offers "Use this one" with the same credentials', () => {
    for (const name of ['Broadcast', 'Chat', 'Conference', 'Generic', 'Webinar']) {
      const text = fs.readFileSync(path.join(__dirname, `../src/components/mediasfuComponents/Mediasfu${name}.tsx`), 'utf8');
      const listener = text.search(/socketDefault\.on\(["']session-replaced["']/);
      const disconnectAt = text.search(/socketDefault\.on\(["']disconnect["']/);
      expect(listener).toBeGreaterThan(0);
      expect(listener).toBeLessThan(disconnectAt);
      const body = text.slice(listener, disconnectAt);
      expect(body).toMatch(/useThisOne: \(\) => \{\s*rejoinWithCredentials\(/);
      expect(body).toMatch(/apiToken: rejoinToken/);
      expect(body).not.toMatch(/sessionSeq/);
    }
  });
});
