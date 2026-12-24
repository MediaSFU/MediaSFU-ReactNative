import AsyncStorage from '@react-native-async-storage/async-storage';
import { hintOnce } from 'mediasfu-shared';
import { Platform } from 'react-native';
import type { ImageSourcePropType } from 'react-native';
import { hintMisspeltOptions } from '../../methods/utils/developerHints';
import { isDefiniteRoomAnswer, takeRoomRequestKey } from '../../methods/utils/roomRequestKey';
import type { CreateRoomOnMediaSFUType, JoinRoomOnMediaSFUType } from '../../methods/utils/joinRoomOnMediaSFU';
import type { RoomColors } from '../core/roomColors';

/** Every button of the room you can hide. */
export const ROOM_PARTS = [
  'microphone',
  'camera',
  'screenShare',
  'leave',
  'people',
  'chat',
  'menu',
  'record',
  'polls',
  'whiteboard',
  'breakoutRooms',
  'translation',
  'invite',
  'devices',
  'display',
  'theme',
  'eventSettings',
  'requests',
  'waiting',
  'coHost',
  'permissions',
  'panelists',
] as const;

export type RoomPart = (typeof ROOM_PARTS)[number];

/** How the room looks and starts. Everything is optional; what you leave out stays as it is. */
export interface RoomConfig {
  /** Your logo: an image of your app, `require('./logo.png')`, or an address. Shown before and after the room. */
  logo?: string | ImageSourcePropType;
  /** Your colors, as `#rrggbb`. They count for every room on the screen. */
  colors?: RoomColors;
  /** What people see first. They can switch in the menu, unless you hide `theme`. Default `dark`. */
  theme?: 'dark' | 'light';
  /**
   * Buttons to leave out. This hides them; it does not forbid anything. What people may do is decided by your server when
   * it creates the room.
   */
  hide?: readonly RoomPart[];
  /**
   * Turn these on as soon as the person is in the room. The phone still asks for permission. Skipped where the host has
   * to agree first. Default: both off.
   */
  start?: { microphone?: boolean; camera?: boolean };
}

/** `call`, `meeting`, `webinar`, `broadcast` or `audio`: the kind of room, and which buttons it shows. */
export type RoomPreset = 'call' | 'meeting' | 'webinar' | 'broadcast' | 'audio';

export const ROOM_PRESETS: Record<
  RoomPreset,
  { eventType: 'conference' | 'webinar' | 'broadcast'; hide: readonly RoomPart[] }
> = {
  call: {
    eventType: 'conference',
    hide: ['record', 'polls', 'whiteboard', 'breakoutRooms', 'panelists', 'permissions', 'coHost', 'eventSettings'],
  },
  meeting: { eventType: 'conference', hide: [] },
  webinar: { eventType: 'webinar', hide: [] },
  broadcast: { eventType: 'broadcast', hide: [] },
  audio: {
    eventType: 'conference',
    hide: ['camera', 'screenShare', 'whiteboard', 'breakoutRooms', 'panelists', 'permissions'],
  },
};

const CONFIG_NAMES = ['logo', 'colors', 'theme', 'hide', 'start'] as const;

/** For plain JavaScript, where the editor can't point at a wrong name. */
export const checkRoomConfig = (config: RoomConfig | undefined): void => {
  if (!config) return;
  hintMisspeltOptions('config', config, CONFIG_NAMES);
  for (const part of config.hide ?? []) {
    if (!ROOM_PARTS.includes(part)) {
      hintOnce(`hide:${part}`, `config.hide has no part \`${part}\`. The parts are: ${ROOM_PARTS.join(', ')}.`);
    }
  }
  for (const name of ['accent', 'background'] as const) {
    const color = config.colors?.[name];
    if (color && !/^#[\da-f]{6}$/i.test(color)) {
      hintOnce(`color:${name}`, `config.colors.${name} is \`${color}\`. Write it as #rrggbb, for example #0f766e.`);
    }
  }
  if (Platform.OS !== 'web' && typeof config.logo === 'string' && /\.svg(?:[?#]|$)/i.test(config.logo)) {
    hintOnce('logo:svg', 'config.logo is an SVG, which a phone does not draw. Use a PNG, a JPG or a WebP.');
  }
};

/** Leaves out the buttons whose `part` is hidden. Without anything hidden, the same list comes back. */
export const withoutHidden = <T>(buttons: T[], hide: readonly RoomPart[] | undefined): T[] =>
  hide?.length
    ? buttons.filter((button) => !hide.includes((button as { part?: RoomPart }).part as RoomPart))
    : buttons;

/** Your server's address, or the address with extra headers, for example your own sign-in. */
export type RoomServer =
  | string
  | {
    /** The full address before `/create-room` and `/join-room`, for example `https://your-app.com/api/mediasfu`. */
    url: string;
    /** Sent with both requests. Give a function when the value changes, as a token does. */
    headers?: Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>);
    /** As in `fetch`. */
    credentials?: RequestCredentials;
  };

/** Says what a phone does with an address that works in a browser. */
export const checkRoomServer = (url: string): void => {
  if (Platform.OS === 'web') return;
  if (!/^https?:\/\//i.test(url)) {
    hintOnce(
      'server:relative',
      `\`server\` is \`${url}\`. A phone needs the full address, for example https://your-app.com/api/mediasfu.`,
    );
  } else if (Platform.OS === 'android' && /^https?:\/\/(?:localhost|127\.0\.0\.1)(?=[:/]|$)/i.test(url)) {
    hintOnce(
      'server:localhost',
      `\`server\` is \`${url}\`. On Android, localhost is the phone itself. Your computer is 10.0.2.2 on the emulator; `
        + 'on a real phone use its address in your network, for example http://192.168.1.20:3000/api/mediasfu.',
    );
  }
};

type Answer = Awaited<ReturnType<CreateRoomOnMediaSFUType>>;

const refuse = (error: string, status?: number, code?: string): Answer => ({
  success: false,
  data: { error, ...(status ? { status } : {}), ...(code ? { code } : {}) },
});

/** A phone waits for minutes on a server it can't reach. */
const ANSWER_WITHIN_MS = 30000;

/**
 * The create and join functions for your own server: the two routes of
 * https://mediasfu.com/docs/usage/secure-backend-proxy/. A create carries an `Idempotency-Key`, the same one when it is
 * repeated after a lost connection, so one press never makes two rooms.
 */
export const roomServerFunctions = (
  server: RoomServer,
): { createMediaSFURoom: CreateRoomOnMediaSFUType; joinMediaSFURoom: JoinRoomOnMediaSFUType } => {
  const { url, headers, credentials } = typeof server === 'string' ? { url: server, headers: undefined, credentials: undefined } : server;
  const base = url.replace(/\/+$/, '');

  const ask = async (route: 'create-room' | 'join-room', payload: object): Promise<Answer> => {
    const address = `${base}/${route}`;
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const requestKey = route === 'create-room'
        ? await takeRoomRequestKey({ url: address, apiUserName: '', body: payload as Record<string, unknown>, storage: {
          getItem: async (key) => AsyncStorage.getItem(key),
          setItem: async (key, value) => { await AsyncStorage.setItem(key, value); },
          removeItem: async (key) => { await AsyncStorage.removeItem(key); },
        } })
        : null;
      const ownHeaders = typeof headers === 'function' ? await headers() : headers;
      timer = setTimeout(() => stop.abort(), ANSWER_WITHIN_MS);
      const response = await fetch(address, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(requestKey ? { 'Idempotency-Key': requestKey.key } : {}),
          ...ownHeaders,
        },
        ...(credentials ? { credentials } : {}),
        body: JSON.stringify(payload),
        signal: stop.signal,
      });
      const body = await response.json().catch((): null => null);
      if (body && isDefiniteRoomAnswer(response.status)) await requestKey?.settle();
      if (!body || typeof body !== 'object') {
        return response.status === 404
          ? refuse(`There is no ${address} on your server.`, 404)
          : refuse('Your server did not answer as expected.', response.status);
      }
      // `{ success, data }` as in our guide, or MediaSFU's own answer passed on as it is.
      const data = body.data && typeof body.data === 'object' ? body.data : body;
      if (response.ok && body.success !== false && data.roomName) return { success: true, data };
      return refuse(body.error ?? data.error ?? 'Your server refused the room.', response.status, body.code ?? data.code);
    } catch {
      return refuse('Your server did not answer.');
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  return {
    createMediaSFURoom: ({ payload }) => ask('create-room', payload),
    joinMediaSFURoom: ({ payload }) => ask('join-room', payload),
  };
};
