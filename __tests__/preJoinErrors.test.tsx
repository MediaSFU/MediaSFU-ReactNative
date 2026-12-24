jest.mock('react-native-picker-select', () => () => null);
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) },
}));
import React from 'react';
import { act, create } from 'react-test-renderer';
import PreJoinPage from '../src/components/miscComponents/PreJoinPage';
import { resetDeveloperHints } from 'mediasfu-shared';

const start = { action: 'create', userName: 'Ava', duration: 15, capacity: 4, eventType: 'conference' } as const;
const join = { action: 'join', userName: 'Ava', meetingID: 'p12345678' } as const;
const parameters = () => ({
  updateIsLoadingModalVisible: jest.fn(), connectSocket: jest.fn(), updateSocket: jest.fn(), updateValidated: jest.fn(),
  updateApiUserName: jest.fn(), updateApiToken: jest.fn(), updateLink: jest.fn(), updateRoomName: jest.fn(),
  updateMember: jest.fn(), showAlert: jest.fn(), connectLocalSocket: jest.fn(async () => { throw new Error('offline'); }),
}) as any;
const none = { apiUserName: '', apiKey: '' };
const show = async (props: any) => {
  await act(async () => { create(<PreJoinPage credentials={none} returnUI={false} {...props} />); });
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
};
let warn: jest.SpyInstance; let error: jest.SpyInstance;
beforeEach(() => {
  resetDeveloperHints();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => { warn.mockRestore(); error.mockRestore(); });

test('a refused create is told to the app', async () => {
  const told = jest.fn();
  await show({ parameters: parameters(), noUIPreJoinOptions: start, onPreJoinError: told,
    createMediaSFURoom: async () => ({ success: false, data: { error: 'Room is full' } }) });
  expect(told).toHaveBeenCalledWith(expect.objectContaining({ action: 'create', message: expect.stringContaining('Room is full') }));
});

test('a join function that throws ends the loading screen and is told', async () => {
  const told = jest.fn(); const p = parameters();
  await show({ parameters: p, noUIPreJoinOptions: join, onPreJoinError: told, joinMediaSFURoom: async () => { throw new Error('no such room'); } });
  expect(told).toHaveBeenCalledWith(expect.objectContaining({ action: 'join', message: expect.stringContaining('no such room') }));
  expect(p.updateIsLoadingModalVisible).toHaveBeenLastCalledWith(false);
});

test('without a listener the reason is in the console', async () => {
  await show({ parameters: parameters(), noUIPreJoinOptions: start, createMediaSFURoom: async () => ({ success: false, data: { error: 'Room is full' } }) });
  expect(error).toHaveBeenCalledWith(expect.stringContaining('Room is full'));
});

test('no form and nothing to start: a hint says what is missing', async () => {
  await show({ parameters: parameters() });
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('noUIPreJoinOptions'));
});

test('an own server that cannot be reached is told', async () => {
  const told = jest.fn();
  await show({ parameters: parameters(), localLink: 'http://media.test', noUIPreJoinOptions: start, onPreJoinError: told });
  expect(told).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('http://media.test') }));
});

test('a media server that refuses is told, too, and no room is opened', async () => {
  const told = jest.fn(); const p = parameters();
  p.connectSocket = jest.fn(async () => ({}));
  await show({ parameters: p, noUIPreJoinOptions: join, onPreJoinError: told,
    joinMediaSFURoom: async () => ({ success: true, data: { roomName: 'p12345678', secret: 's', link: 'https://m.test' } }) });
  expect(told).toHaveBeenCalledTimes(1);
  expect(told).toHaveBeenCalledWith({ action: 'join', message: 'Invalid credentials.' });
  expect(p.updateValidated).not.toHaveBeenCalled();
});

test('a refusal keeps its code and status', async () => {
  const told = jest.fn();
  await show({ parameters: parameters(), noUIPreJoinOptions: start, onPreJoinError: told,
    createMediaSFURoom: async () => ({ success: false, data: { error: 'No credit', code: 'NO_CREDIT', status: 402 } }) });
  expect(told).toHaveBeenCalledWith({ action: 'create', message: 'Unable to create room. No credit', code: 'NO_CREDIT', status: 402 });
});

test('an app can draw the form itself: filled in, and with our requests behind it', async () => {
  let form: any; const asked = jest.fn(async () => ({ success: false, data: { error: 'Room is full' } }));
  await show({ parameters: parameters(), returnUI: true, prefill: { meetingID: 'p12345678', eventType: 'webinar' }, joinMediaSFURoom: asked,
    renderForm: (given: any) => { form = given; return null; } });
  expect(form.values).toMatchObject({ eventID: 'p12345678', eventType: 'webinar', name: '' });
  await act(async () => form.set.name('ava'));
  await act(async () => { form.submit(); await new Promise((r) => { setTimeout(r, 20); }); });
  expect(asked).toHaveBeenCalledWith(expect.objectContaining({ payload: { action: 'join', meetingID: 'p12345678', userName: 'ava' } }));
  expect(form.error).toContain('Room is full');
  expect(form.busy).toBe(false);
});

test('your own server: when only the bridge to MediaSFU Cloud is refused, the room goes on and no error is told', async () => {
  const told = jest.fn(); const p = parameters();
  const socket = { emit: jest.fn((_name: string, _data: unknown, answer: any) => answer({ success: true, secret: 's' })) };
  p.connectLocalSocket = jest.fn(async () => ({ socket, data: { apiUserName: 'someone', apiKey: 'k'.repeat(64) } }));
  p.connectSocket = jest.fn(async () => ({})); // the cloud refuses
  await show({ parameters: p, localLink: 'http://media.test', connectMediaSFU: true, noUIPreJoinOptions: start, onPreJoinError: told,
    createMediaSFURoom: async () => ({ success: true, data: { roomName: 'p12345678', secret: 's', link: 'https://m.test', publicURL: 'https://m.test' } }) });
  expect(p.connectSocket).toHaveBeenCalledTimes(1);
  expect(p.updateValidated).toHaveBeenCalledWith(true);
  expect(told).toHaveBeenCalledTimes(0);
});
