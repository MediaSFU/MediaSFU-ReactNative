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
