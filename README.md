# MediaSFU React Native SDK

Build native meetings, webinars, broadcasts, chat rooms, live classrooms,
commerce streams, podcasts, and other real-time products on iOS and Android.
MediaSFU manages signaling, WebRTC transports, room state, and media lifecycle;
you choose how much of the interface to keep.

`mediasfu-reactnative` is a React Native WebRTC SDK for video conferencing,
video calls, webinars, interactive live streaming, screen sharing, recording,
whiteboards, chat, translation-aware rooms, AI-assisted experiences, prebuilt
UI, targeted customization, and fully headless custom UI.

## What people get in your app

One room for people who otherwise couldn't talk to each other. Turn on what you need:

- **[Sign language](https://mediasfu.com/sign-language).** A 3D avatar signs what people say, in American or British Sign Language. Signing in ASL becomes captions and a voice (beta).
- **[Live translation](https://mediasfu.com/live-translation-api).** Everyone speaks their own language and hears the others in theirs, with live captions, in 50+ languages.
- **[AI agents by web and phone](https://mediasfu.com/ai-agents).** They hold a real conversation. You read along live, and a person can take over mid-call.
- **[Widgets](https://mediasfu.com/widgets/).** Calls and AI agents to embed in your website.

**Already meeting in Zoom, Teams or Google Meet?** [Meeting Assist](https://mediasfu.com/meeting-assist) adds live translation, captions and AI notes to the call you are in, with the Chrome extension or the MediaSFU app on Windows, Mac, Linux, iPhone and Android. Nobody else in the call installs anything. It is a MediaSFU product of its own, beside this SDK.

**New here?** [React Native guide](https://mediasfu.com/docs/sdks/react-native/) · [All SDKs](https://mediasfu.com/docs/sdks/) · [Recipes to copy](https://mediasfu.com/docs/usage/copy-paste-recipes/)

<p align="center">
  <a href="https://mediasfu.com/storybook/?path=/story/mediasfu-components-modern-mediasfu-generic--default">
    <img src="https://mediasfu.com/images/demos/showcase_all.webp" width="960" alt="MediaSFU product showcase: calls, classrooms, broadcasts, live commerce, and AI experiences" />
  </a>
</p>

<p align="center"><a href="https://mediasfu.com/storybook/?path=/story/mediasfu-components-modern-mediasfu-generic--default">Open the live ModernMediasfuGeneric preview →</a></p>

## Sign language in every conversation

<a href="https://mediasfu.com/sign-language"><img align="right" width="220" src="https://mediasfu.com/images/usecases/sign-assist-signer-560.webp" alt="A woman signs hello to her camera"></a>

Deaf and hearing people meet in the same room, each in their own language.

- **Speech becomes signing.** A 3D avatar signs what people say, in American (ASL) or British Sign Language (BSL).
- **Signing becomes captions and a voice (beta).** Someone signs ASL to an ordinary camera, one sign at a time for now. Everyone reads it, and can hear it, in English or over 90 other languages.
- **One field on your server.** Your app doesn't change: the room it already shows has the avatar and the captions.

```ts
// On your server, with your account's API key: npm install mediasfu-shared
import {
  createRoomOnMediaSFU,
  getSignAssistOnMediaSFU,
  stopSignAssistOnMediaSFU,
} from 'mediasfu-shared/methods';

const account = {
  apiUserName: process.env.MEDIASFU_API_USERNAME!,
  apiKey: process.env.MEDIASFU_API_KEY!,
};

const created = await createRoomOnMediaSFU({
  payload: {
    action: 'create', userName: 'dana', duration: 60, capacity: 10, eventType: 'conference',
    signAssist: {
      signers: ['dana'],
      avatar: true,
      voice: true, // also speak what is signed
      outputLanguage: 'es', // captions and voice from signing; English when left out
    },
  },
  ...account,
});

if (!created.success || !created.data || !('roomName' in created.data)) {
  throw new Error(JSON.stringify(created.data)); // for example SIGN_ASSIST_NOT_ENABLED
}
const { roomName } = created.data;

// While the room runs: state, minutes and charge so far. Or stop it early.
await getSignAssistOnMediaSFU({ roomName, ...account });
await stopSignAssistOnMediaSFU({ roomName, ...account });
```

`signers` are the user names whose signing is read. For BSL, use `signLanguage: 'bfi'` with `signers: []`: the avatar signs
what is said.

In meetings from $0.06 a minute for the avatar alone. This example, with one person signing, the avatar and the voice, is
$0.25 a minute. On any paid plan, and we turn it on for your account when you ask. [All prices](https://mediasfu.com/docs/usage/sign-assist-pricing/)

**[See it](https://mediasfu.com/sign-language)** · **[API](https://mediasfu.com/sign-language-api)** · **[Guide](https://mediasfu.com/docs/usage/sign-assist/)** · **[Request access](https://mediasfu.com/support)**

## Install

Works with React Native 0.82 to 0.89. A new app:

```bash
npx @react-native-community/cli@latest init MyRoom
cd MyRoom
```

React Native links native code only for packages that your own `package.json` names, so install them together with the
SDK:

```bash
npm install mediasfu-reactnative mediasoup-client@~3.27.2 \
  react-native-webrtc@^124.0.8 react-native-permissions@^5.0.2 react-native-sound@^0.11.2 \
  @react-native-async-storage/async-storage@^2.2.0 @react-native-clipboard/clipboard@^1.14.3 \
  @react-native-picker/picker@^2.7.5 react-native-image-picker@^8.3.1 react-native-vector-icons@^10.2.0 \
  react-native-safe-area-context@^5.7.0 react-native-gesture-handler@^2.32.0 \
  react-native-reanimated react-native-worklets
```

Keep the versions as written. React Native can't read `mediasoup-client` 3.28 and newer. In an app with React Native 0.82 to
0.86, end the line with `react-native-reanimated@~4.5.3 react-native-worklets@~0.11.3` instead.

**Android**, in `android/app/src/main/AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
```

`ACCESS_NETWORK_STATE` has no question for the person, but leave it in: without it, the app can close when the first connection starts.

and at the end of `android/app/build.gradle`, for the icons:

```gradle
apply from: file("../../node_modules/react-native-vector-icons/fonts.gradle")
```

**iOS**, in `ios/MyRoom/Info.plist`:

```xml
<key>NSCameraUsageDescription</key>
<string>The room shows your camera to the other people in it.</string>
<key>NSMicrophoneUsageDescription</key>
<string>The room lets the other people in it hear you.</string>
```

In `ios/Podfile`, above `target 'MyRoom' do`. Without these lines the camera and the microphone never start:

```ruby
def node_require(script)
  require Pod::Executable.execute_command('node', ['-p',
    "require.resolve('#{script}', {paths: [process.argv[1]]})", __dir__]).strip
end
node_require('react-native-permissions/scripts/setup.rb')
setup_permissions(['Camera', 'Microphone'])
```

Then `cd ios && pod install`.

**Both**: add the worklets plugin as the last one in `babel.config.js`, and restart Metro with
`npm start -- --reset-cache`:

```js
module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: ['react-native-worklets/plugin'],
};
```

Screen sharing and backgrounds need a little more: [their guide](docs/SCREEN_SHARE_AND_BACKGROUNDS.md).

## Choose your integration level

| Goal | Start with |
| --- | --- |
| Ship a complete room in one line | `MediasfuRoom` |
| Ship a complete room quickly | `MediasfuGeneric`, `MediasfuConference`, `MediasfuWebinar`, `MediasfuBroadcast`, or `MediasfuChat` |
| Use the premium themed shell | `ModernMediasfuGeneric` |
| Keep the room but brand selected surfaces | `uiOverrides`, `customVideoCard`, `customAudioCard`, and `customMiniCard` |
| Replace the whole room shell | `customComponent` |
| Your own screens, nothing to connect | `useMediasfuRoom()` |
| Render and control everything yourself | `returnUI={false}` with `useMediasfuHeadless()` |
| Move the standard UI around one headless engine | `ModernMediasfuGenericHead` |

The SDK includes microphone, camera, screen sharing, remote audio/video,
participants, chat, waiting and request flows, moderation, recording,
whiteboard, polls, breakout rooms, captions, and translation-aware room
surfaces. Backend policy still determines which features a participant may use.

## First working room

```tsx
import { MediasfuRoom } from 'mediasfu-reactnative';

export default function App() {
  return (
    <MediasfuRoom credentials={{ apiUserName: 'your-api-username', apiKey: 'your-64-character-api-key' }} />
  );
}
```

That is a complete room: the Create / Join form, video, chat, screen sharing and leave.

**In your app, the key stays on your server.** Give the address of your two routes in place of `credentials`. With a
name, the person goes straight in:

```tsx
<MediasfuRoom
  preset="call"              // call, meeting, webinar, broadcast or audio
  room="p12345678"           // leave it out to create a room
  name="ava"                 // leave it out to show the form
  server="https://your-app.com/api/mediasfu" // your routes, see the secure proxy below
  config={{
    logo: require('./logo.png'),
    colors: { accent: '#0f766e', background: '#06121a' },
    hide: ['record', 'polls'],
    start: { microphone: true, camera: true },
  }}
  onError={(error) => console.warn(error.message)}
  onEnded={() => navigation.navigate('ThankYou')}
/>
```

Everything is optional, and your editor offers every value. `MediasfuRoom` also takes all options of
`ModernMediasfuGeneric`, the room underneath it, such as `uiOverrides`. Rooms you already have keep working as they are.

Give the room a whole screen. It keeps clear of the notch and the home bar by itself. On Android, the back button closes
an open window first and asks before the person leaves the call. When your app takes the room off the screen, the person
leaves the call: the microphone, the camera and the connection stop.

> **Credentials are for your own device only.** They can be read out of an app. See
> [the secure proxy](#secure-createjoin-proxy-for-production).

#### The address of your server while you build

A phone needs the full address, `/api/mediasfu` alone is not enough. For a server on your own computer:

| Your app runs on | `server` |
| --- | --- |
| The iPhone simulator | `http://localhost:3000/api/mediasfu` |
| The Android emulator | `http://10.0.2.2:3000/api/mediasfu` |
| A real phone in the same Wi-Fi | your computer's address, for example `http://192.168.1.20:3000/api/mediasfu` |

Plain `http://` is for debug builds. A released app needs `https://`.

### The options you need first

| You want to | `MediasfuRoom` | `ModernMediasfuGeneric` |
| --- | --- | --- |
| Try it on your own device | `credentials` | `credentials` |
| Keep the key on your server | `server` | `createMediaSFURoom` and `joinMediaSFURoom`, both |
| Skip the form: name and room come from your app | `name` and `room` | `noUIPreJoinOptions` with `autoProceedPreJoin` ([example](#skip-the-join-form)) |
| Show your logo, your colors, a light room | `config` | `config` |
| Leave out buttons | `config.hide`, or a `preset` | `config.hide` |
| Start with the microphone or camera on | `config.start` | `config.start` |
| Know why a room did not start | `onError` | `onPreJoinError` |
| Know when the call is over | `onEnded` | `onRoomEnded` |
| Replace a button, a card or a window | `uiOverrides` | `uiOverrides` |
| Use your own MediaSFU Open server | `localLink` | `localLink` |
| Build every screen yourself | [`useMediasfuRoom()`](#your-own-screens) | `useMediasfuHeadless()` |

Every option is explained in your editor when you point at it. A misspelt one is named in the console.

### Hide a button

```tsx
<MediasfuRoom server="https://your-app.com/api/mediasfu" config={{ hide: ['screenShare', 'record'] }} />
```

The parts are `microphone`, `camera`, `screenShare`, `leave`, `people`, `chat`, `menu`, `record`, `polls`, `whiteboard`,
`breakoutRooms`, `translation`, `invite`, `devices`, `display`, `theme`, `eventSettings`, `requests`, `waiting`, `coHost`,
`permissions` and `panelists`. Hiding is about the screen. What a person may do is decided by your server when it creates the
room.

### Your own screens

The people, their video, the controls and the error in one hook. `engine` is the connection and everybody's sound; put it
anywhere, it shows nothing:

```tsx
import { Button, Text, View } from 'react-native';
import { RTCView } from 'react-native-webrtc';
import { useMediasfuRoom } from 'mediasfu-reactnative';

export function Call() {
  const room = useMediasfuRoom({ room: 'p12345678', name: 'ava', server: 'https://your-app.com/api/mediasfu' });
  return (
    <View style={{ flex: 1 }}>
      {room.engine}
      {room.people.map((person) => (
        <View key={person.name} style={{ flex: 1 }}>
          {person.video && <RTCView streamURL={person.video.toURL()} objectFit="cover" style={{ flex: 1 }} />}
          <Text>{person.name}</Text>
        </View>
      ))}
      <Button title={room.micOn ? 'Mute' : 'Unmute'} onPress={room.controls.toggleMic} />
      <Button title="Leave" onPress={() => room.controls.leave()} />
      {room.error && <Text>{room.error.message}</Text>}
    </View>
  );
}
```

`person.video` is `null` while the camera is off. `room.ended` is true once the person is out, and `room.retry()` starts
again: nothing starts by itself.

`ModernMediasfuGeneric` opens the Create / Join form. The classic rooms (`MediasfuGeneric`, `MediasfuConference` and so
on) open a page that asks for an existing room's token, unless you pass `PrejoinPage={PreJoinPage}`.

### Skip the join form

`<MediasfuRoom room={roomName} name={userName} server="https://your-app.com/api/mediasfu" />` does it. With `ModernMediasfuGeneric`:

Your app knows the person and the room. This joins at once and then shows the complete MediaSFU screen:

```tsx
import { ModernMediasfuGeneric } from 'mediasfu-reactnative';
import { createMediaSFURoom, joinMediaSFURoom } from './room-proxy'; // see the next section

export function Call({ roomName, userName, onDone }) {
  return (
    <ModernMediasfuGeneric
      createMediaSFURoom={createMediaSFURoom}
      joinMediaSFURoom={joinMediaSFURoom}
      autoProceedPreJoin
      noUIPreJoinOptions={{ action: 'join', meetingID: roomName, userName }}
      onPreJoinError={(error) => console.warn(error.message)}
      onRoomEnded={onDone}
    />
  );
}
```

To create the room instead, pass
`{ action: 'create', userName, duration: 60, capacity: 10, eventType: 'conference' }`. A `userName` has 2 to 10 letters or
digits and starts with a letter.

**MediaSFU Open is your own running media server.** You deploy and operate the
MediaSFU Open server, then point `localLink` at its reachable HTTPS/LAN URL.
Setting `localLink` does not start a server, and a physical phone's `localhost`
is the phone itself—not your development computer.

## Secure create/join proxy for production

With `MediasfuRoom`, the address is enough. It sends the room, never a key, to `<server>/create-room` and
`<server>/join-room`; [the guide](https://mediasfu.com/docs/usage/secure-backend-proxy/) has both routes. Your own sign-in
goes along like this, read again for every request:

```tsx
<MediasfuRoom
  server={{
    url: 'https://your-app.com/api/mediasfu',
    headers: async () => ({ Authorization: `Bearer ${await getYourAppSessionToken()}` }),
  }}
/>
```

For the other rooms, pass both room callbacks and no credentials. The callbacks send only the room payload to your
authenticated backend. Your server adds the real MediaSFU credentials from its private environment variables after it
authorizes the user and requested role.

```ts
import type {
  CreateRoomOnMediaSFUType,
  JoinRoomOnMediaSFUType,
} from 'mediasfu-reactnative';

type RoomResult = Awaited<ReturnType<CreateRoomOnMediaSFUType>>;

async function proxyRoom(path: 'create' | 'join', payload: unknown): Promise<RoomResult> {
  const response = await fetch(`https://api.example.test/rooms/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await getYourAppSessionToken()}`,
    },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) {
    return {
      success: false,
      data: { error: body.error ?? `Room ${path} failed (${response.status}).` },
    };
  }
  return { success: true, data: body.data };
}

export const createMediaSFURoom: CreateRoomOnMediaSFUType = ({ payload }) =>
  proxyRoom('create', payload);
export const joinMediaSFURoom: JoinRoomOnMediaSFUType = ({ payload }) =>
  proxyRoom('join', payload);
```

```tsx
<ModernMediasfuGeneric
  createMediaSFURoom={createMediaSFURoom}
  joinMediaSFURoom={joinMediaSFURoom}
/>
```

The backend must authenticate the app
user, validate and allowlist the payload, enforce capacity/duration/role policy,
rate-limit requests, call the MediaSFU room API with server-only credentials,
and normalize its reply to `{ success, data }`. Inject **both** callbacks so no
create or join path can fall back to the default credential-bearing request.

To embed the room inside a dashboard or split screen, give the host `View` an
explicit size. The generic measures that boundary through `onLayout` and uses
it consistently for orientation, controls, sidebars, `MainContainer`,
`MainAspect`, `MainScreen`, and override props. If the dimensions are already
known, pass `containerDimensions={{ width, height }}` to avoid waiting for the
first layout event. Do not derive native layout from browser viewport fractions.

## Customize without rebuilding the runtime

Override only the pieces your product owns and keep the rest of the tested room:

```tsx
import {
  MediasfuConference,
  PreJoinPage,
  type MediasfuUICustomOverrides,
} from 'mediasfu-reactnative';
import BrandedMessages from './BrandedMessages';
import ProductControls from './ProductControls';

const uiOverrides: MediasfuUICustomOverrides = {
  messagesModal: { component: BrandedMessages },
  controlButtons: { component: ProductControls },
};

export function BrandedRoom() {
  return <MediasfuConference PrejoinPage={PreJoinPage} uiOverrides={uiOverrides} localLink={MEDIA_SERVER} />;
}
```

Use `customComponent` when your app owns the entire visible workspace but still
wants the component-managed room lifecycle. Move to the headless adapter when
your UI also needs a clean state/action interface.

## Reuse SDK panels in your own layout

Headless mode can combine your application layout with exported SDK controls.
Keep the room engine mounted with `returnUI={false}`, receive its parameter
publications, and pass the latest room parameters to the panel you import.

Keep modal visibility connected to the room:

1. Open the panel through the room's matching updater, such as
   `updateIsRecordingModalVisible(true)`.
2. Bind the component's `isRecordingModalVisible` prop to the current room
   value, and make its `onClose` callback call
   `updateIsRecordingModalVisible(false)`.
3. Pass the current room parameters and the component's required callbacks,
   including recording confirmation and start actions.
4. Customize supported styles, wrappers, or overrides without replacing the
   underlying room callbacks.

Visibility props differ between components; use the exported component's
contract, not a generic `isVisible` prop for every panel. Do not maintain a
second independent visibility flag. With headless mode, built-in sidebar
navigation is not your application's navigation.

Opening a panel does not start recording or grant media permission. Keep
confirmation, permission checks, and teardown under the room engine's control.

## Render the standard UI from one headless engine

Use `ModernMediasfuGenericHead` when you want the complete standard native UI
in a different part of your component tree. The Head is only a renderer: the
original Generic remains the sole owner of sockets, transports, media, room
state, modal visibility, and sidebar navigation.

```tsx
import { View } from 'react-native';
import {
  ModernMediasfuGeneric,
  ModernMediasfuGenericHead,
  useMediasfuHeadless,
} from 'mediasfu-reactnative';

export function RelocatedStandardRoom() {
  const room = useMediasfuHeadless();

  return (
    <View style={{ flex: 1 }}>
      <ModernMediasfuGeneric
        returnUI={false}
        renderUIExternally
        sourceParameters={room.sourceParameters}
        updateSourceParameters={room.updateSourceParameters}
        onMediaChanged={room.onMediaChanged}
      />
      <ModernMediasfuGenericHead parameters={room.parameters} />
    </View>
  );
}
```

Do not mount a second Generic for the visible surface. Keep
`sourceParameters` stable and let the Head call the engine's pure
`getCurrentParams()` reader; it never calls `getUpdatedAllParams()` during
render.

## Sign-language assistant (MediaSFU Cloud)

Ask for MediaSFU's sign-language assistant when you create a room. It turns the listed signers' signing into captions
(and into speech with `voice: true`), and its avatar can sign what is spoken. It is paid per started minute from the
account's sign credit, so create these rooms from your server with the account API key.

```ts
import {
  createRoomOnMediaSFU,
  getSignAssistOnMediaSFU,
  stopSignAssistOnMediaSFU,
} from 'mediasfu-reactnative';

const created = await createRoomOnMediaSFU({
  payload: {
    action: 'create',
    userName: 'host01',
    duration: 60,
    capacity: 10,
    signAssist: { signers: ['host01'], avatar: true, required: false }, // or simply: signAssist: true
  },
  apiUserName,
  apiKey,
});

const data = created.data;
if (data && 'error' in data) {
  console.error(data.code, data.error); // for example 'SIGN_CREDITS_REQUIRED' (HTTP 402)
} else if (data) {
  console.log(data.signAssist?.state); // 'joining' or 'joined'; 'refused' with a reason when required is false
}

// Later: state, minutes and charge so far, and a caption stream for your own player; or stop it early.
const status = await getSignAssistOnMediaSFU({ roomName: 'your-room-name', apiUserName, apiKey });
await stopSignAssistOnMediaSFU({ roomName: 'your-room-name', apiUserName, apiKey });
```

- `signers`: up to 4 participant names (2-10 letters or digits) whose signing is read. Default: the creating `userName`.
  An empty list with the avatar on is avatar-only.
- `required` (default `true`) refuses the whole create when the assistant cannot come (`SIGN_CREDITS_REQUIRED`,
  `SIGN_ASSIST_NOT_ENABLED`, `SIGN_ASSIST_UNAVAILABLE`, ...). With `false` the room opens without it.
- A refused create keeps `error` as before and adds the server's `code` and the HTTP `status`.

### Change who signs, choose the sign language

These need `mediasfu-shared` 1.8.0 or later.

```ts
import {
  updateSignAssistSignersOnMediaSFU,
  updateSignAssistOutputLanguageOnMediaSFU,
  getSignAssistLanguagesOnMediaSFU,
} from 'mediasfu-reactnative';

// While the room runs: whose signing is read from now on (a guest can be named before joining, by the exact name).
await updateSignAssistSignersOnMediaSFU({ roomName: 'your-room-name', signers: ['host01', 'guest7'], apiUserName, apiKey });

// The language of the captions and voice from signing ('' is English); on create, send signAssist.outputLanguage. It does
// not change the sign language the avatar signs in, or the price. The status read carries outputLanguage.
await updateSignAssistOutputLanguageOnMediaSFU({ roomName: 'your-room-name', outputLanguage: 'fr', apiUserName, apiKey });

// The sign languages a create can ask for now. American Sign Language ('ase') is the default; a language with
// readsSigning false (such as British Sign Language, 'bfi') is avatar only: send no signers and no voice.
const langs = await getSignAssistLanguagesOnMediaSFU({ apiUserName, apiKey });
const bsl = langs.success ? langs.data.find((l) => l.code === 'bfi') : undefined;
const signAssist = bsl ? { avatar: true, signers: [], signLanguage: bsl.code } : true;
```

### Send fields this SDK does not type yet, and read the whole reply

When MediaSFU adds a room field, you can use it the day it ships, with no SDK update: put it in `extra`, and read new
reply fields from `raw`. The server still checks every field, so `extra` is no way around a rule.

```ts
import { createRoomOnMediaSFU, joinRoomOnMediaSFU } from 'mediasfu-reactnative';

const created = await createRoomOnMediaSFU({
  payload: {
    action: 'create',
    userName: 'host01',
    duration: 60,
    capacity: 10,
    signAssist: { signers: ['host01'], avatar: true },
    extra: { someNewField: true }, // sent as is beside the typed fields
  },
  apiUserName,
  apiKey,
});

if (!created.success) {
  const error = created.data as { error: string; code?: string; status?: number } | null;
  console.error(error?.code, error?.status, created.raw); // the server's code, the HTTP status, its whole reply
} else {
  console.log(created.raw?.someNewReplyField); // any reply field, typed or not
}

const joined = await joinRoomOnMediaSFU({
  payload: { action: 'join', meetingID: 'your-room-name', userName: 'guest1', extra: { someNewField: 1 } },
  apiUserName,
  apiKey,
});
console.log(joined.raw); // also on a refusal, beside data.code and data.status
```

- `extra` on create and join options (and the body of `stopSignAssistOnMediaSFU`): each field is sent unless a typed
  field already sets it. `action`, `userName`, `meetingID` and the credentials can never be set from `extra`.
- `raw` on every create, join and sign assist result: the server's JSON reply as received, on success and on refusal.
  `data` is unchanged. `raw` is absent when the request never reached MediaSFU or the reply was not JSON.
- Prices and quality are not SDK options, in `extra` or anywhere else: MediaSFU sets them on the server.

## Feature-rich headless quick start

This example consumes the primary incoming stream, keeps every prepared remote
audio component mounted, publishes microphone/camera changes, reports action
failures, and leaves cleanly. It is the same foundation you can place beneath a
classroom, auction, live-sales, support, or watch-party interface.

```tsx
import React, { useState } from 'react';
import { Button, Text, View } from 'react-native';
import { RTCView } from 'react-native-webrtc';
import {
  AudioGrid,
  ModernMediasfuGeneric,
  useMediasfuHeadless,
} from 'mediasfu-reactnative';

export function HeadlessRoom() {
  const room = useMediasfuHeadless();
  const [notice, setNotice] = useState('');
  const primary =
    room.screenShare.stream ?? room.remoteVideos[0]?.stream ?? room.localVideo;

  const run = async (action: () => Promise<{ ok: boolean; error: string }>) => {
    const result = await action();
    setNotice(result.ok ? '' : result.error);
  };

  return (
    <View style={{ flex: 1 }}>
      <ModernMediasfuGeneric
        localLink="https://media.example.test"
        connectMediaSFU={true}
        returnUI={false}
        noUIPreJoinOptions={{ action: 'create', userName: 'host', duration: 60, capacity: 10, eventType: 'conference' }}
        onPreJoinError={(error) => setNotice(error.message)}
        sourceParameters={room.sourceParameters}
        updateSourceParameters={room.updateSourceParameters}
        onMediaChanged={room.onMediaChanged}
      />

      <Text>{room.ready ? 'Room ready' : room.readiness.reason}</Text>
      <Text>{room.participants.length} participants</Text>
      {!!primary && (
        <RTCView
          streamURL={(primary as any).toURL()}
          objectFit="cover"
          style={{ flex: 1 }}
        />
      )}

      <Button
        disabled={!room.ready}
        title={room.micOn ? 'Mute' : 'Unmute'}
        onPress={() => void run(room.controls.toggleMic)}
      />
      <Button
        disabled={!room.ready}
        title={room.cameraOn ? 'Camera off' : 'Camera on'}
        onPress={() => void run(room.controls.toggleCamera)}
      />
      <Button
        disabled={!room.ready}
        title="Share screen"
        onPress={() => void run(room.controls.toggleScreenShare)}
      />
      <Button title="Leave" onPress={() => void run(room.controls.leave)} />
      {!!notice && <Text accessibilityRole="alert">{notice}</Text>}

      {/* Mount every entry; audio is independent of the visible video page. */}
      <View style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}>
        <AudioGrid componentsToRender={room.audioComponents} />
      </View>
    </View>
  );
}
```

`room.remoteVideos` and `room.screenShare` are the consumption projections.
`room.controls` publishes and switches normal device media. For app-created
media, use `room.produce.media(stream, kind)`, `replaceTrack(track)`, and
`stop(kind)`. Browser-only canvas/element helpers are exported by the shared
contract but require platform-appropriate native media sources on iOS/Android.

The adapter also exposes:

- `room.moderation`: mute/disable/remove participants, waiting-room decisions,
  request decisions, co-host assignment, and permission-aware UI state;
- `room.session`: recording, whiteboard, polls, and breakout state/actions;
- `room.controls`: chat, screen share, device selection, camera flip, and leave;
- `room.parameters`: the newest complete parameter bag for an advanced feature
  not yet wrapped by the adapter.

Every action returns `{ ok, error }`; show `error` instead of leaving a control
that silently appears broken. Keep `sourceParameters` stable, accept every
publication, and bind `onMediaChanged`—no polling is required. Never call
`getUpdatedAllParams()` from render or a timer; it republishes. Pure reads use
`getCurrentParams()`.

## Virtual backgrounds and breakout rooms in a custom native UI

Keep `ModernBackgroundModal` mounted with the room and drive it from the latest
published parameters. Do not copy its camera-processing lifecycle into screen
state. Render self-view from `useMediasfuHeadless().localVideo`; the resolver
prefers the active virtual stream over the raw camera so local and remote views
agree.

For breakout rooms, pass the current room bag to
`ModernBreakoutRoomsModal`, save assignments before Start, and show validation
failures in your own native notice. A participant moves only through the SDK's
room transition; filtering cards locally cannot update membership or consumer
pause/resume state.

## Host leave and rejoin

Hosts can choose **Leave room** or **End for everyone**. **Leave room** keeps the room running so the host can rejoin later; **End for everyone** closes it for all participants. Programmatic callers pass `endRoomOnHostExit: false` to leave without ending the room; the default is `true`.

## Screen-share audio

When a participant shares a browser tab or screen together with its sound, everyone in the room hears it, including
Android and iOS users. The audio plays through its own card, labelled `<name> · Screen audio`, which appears while sound
is playing. It never counts as the sharer speaking, so it does not move the active-speaker tile or the sharer's audio
level. Tapping the card mutes or unmutes the screen audio on that device only.

| Platform | Hears screen audio | Can share screen audio |
|---|---|---|
| Android and iOS apps | Yes | Only through [your own capture](#your-own-screen-capture) that supports audio |
| Web build in Chrome, Edge, Opera or Brave on desktop | Yes | Yes, for a tab (and the whole screen on Windows and ChromeOS) |
| Web build in Firefox, Safari or a mobile browser | Yes | No: the share is video only and no audio prompt is shown |

On a web build that can capture audio, starting a screen share first asks **Share audio too?** with **Screen + audio**,
**Screen only** and **Cancel**, then opens the browser's picker. Nothing changes on media servers that do not accept
screen audio: the share stays video only and the question is not shown.

The room parameters let you change the default:

```tsx
import { toggleScreenAudio } from 'mediasfu-reactnative';

parameters.updateScreenAudioMode('always'); // 'ask' (default), 'always' or 'never'
parameters.updateScreenAudioEnabled(false); // never request screen audio

// Mute or unmute the audio you are sharing without stopping the screen share.
toggleScreenAudio({ parameters });
```

`ScreenAudioPlayer` and `ScreenAudioPrompt` are exported if you build your own room UI.

## Screen sharing and virtual backgrounds on Android and iOS

Since 2.9.0 the SDK shares the screen natively (Android MediaProjection, iOS ReplayKit broadcast
extension) and runs blur and picture backgrounds on the camera (ML Kit on Android, Vision on iOS 15+). The **Share
Screen** button and **Settings → Virtual Background** work in every prebuilt room. Android needs no setup (the SDK's manifest adds the media-projection permissions). iOS needs a Broadcast Upload
Extension target and an app group; the SDK ships the extension's sources.

Setup, store notes and the code API: [docs/SCREEN_SHARE_AND_BACKGROUNDS.md](docs/SCREEN_SHARE_AND_BACKGROUNDS.md).

### Your own screen capture

To use a different capture, for example one that also captures system audio, hand it to the room and the SDK does the
rest: it publishes the stream as a screen share with the usual screen layout, stop handling and, when the media server
supports it, the stream's audio as screen audio. It replaces the built-in capture on every platform.

```tsx
import { Platform } from 'react-native';
import { ModernMediasfuGeneric, ScreenCaptureProvider } from 'mediasfu-reactnative';

const screenCapture: ScreenCaptureProvider = {
  // Return the stream to share, or null if the user cancelled. Throwing shows "Could not share screen".
  getDisplayMedia: async ({ width, height, frameRate, audio }) =>
    myScreenCapture.start({ width, height, frameRate, audio }),
  // Only if your capture can include device or app audio; enables the "Share audio too?" question.
  supportsAudio: Platform.OS === 'android',
  // Runs once when the share stops (share button, host action, or the video track ending).
  onStop: () => myScreenCapture.stop(),
};

<ModernMediasfuGeneric credentials={credentials} uiOverrides={{ screenCapture }} />;
```

`screenCapture` can also be just the `getDisplayMedia` function. It is used on every platform when set, so a web build
can share a canvas or another custom source the same way. To replace the whole start flow instead, pass
`uiOverrides.startShareScreen` as `{ implementation }` or `{ wrap: (defaultStart) => ... }`.

Test your capture on physical devices: platform permissions, the Android foreground-service notification and the iOS
broadcast picker belong to your app.

## Connection errors

When a room cannot be joined, the welcome and pre-join pages say why instead of showing a generic failure. For your own
flows, `connectSocket` rejects with a `MediaSocketConnectError`:

| Field | Meaning |
|---|---|
| `phase` | `before-open` (the server could not be reached), `after-open` (the connection closed before the room was ready), `rejected` (the media server refused the join and said why) or `timeout` |
| `reason`, `stage` | Why the media server refused the join, when `phase` is `rejected` |
| `elapsedMs`, `online` | How long the attempt took, and whether the device reported a network connection |
| `retryable` | `false` when trying again with the same credentials cannot succeed |

```tsx
import { describeMediaSocketError, isRetryableMediaSocketError } from 'mediasfu-reactnative';

try {
  await connectSocket({ apiUserName, apiToken, link });
} catch (error) {
  showAlert({ message: describeMediaSocketError(error), type: 'danger' });
  if (!isRetryableMediaSocketError(error)) {
    // Ask your backend to join the room again for fresh credentials.
  }
}
```

| Reason | What the user sees | Retry? |
|---|---|---|
| `invalid-credentials` | The room did not accept these credentials. Check the room ID and your access, or rejoin the room. | No. Rejoin through your backend; joining the same name twice replaces the earlier credentials. |
| `meeting-minutes-unavailable` | This room cannot start because its account has no meeting minutes left. Contact the room host. | No |
| `invalid-request` | The connection request was incomplete or invalid. Check the room details and try again. | No |
| `api-check-failed` | The media server could not verify this room right now. Please try again shortly. | Yes |
| Any other refusal | The media server closed the connection before the room was ready. Please try again. | Yes |

Refusals that cannot succeed are never retried automatically. Failures caused by the device being offline or unable to
reach the server do not count toward the join page's limit of ten attempts.

## Platform and release checklist

- Configure Android/iOS microphone, camera, Bluetooth, and screen-capture
  permissions required by your product.
- Test on physical Android and iOS devices, including background/foreground,
  route changes, permission denial, network loss, and rejoin.
- Keep all prepared audio entries mounted, even when their video tile is on a
  different page.
- Hide moderation/session controls until the corresponding permission and room
  state allow them.
- Await Leave before dismissing the room screen; stop any app-created tracks.
- Never ship reusable Cloud credentials in a public application bundle.

## Troubleshooting

| What you see | Likely cause | What to do |
|---|---|---|
| "The room did not accept these credentials…" | The media server refused the room credentials, often because the same name joined twice and the newer join replaced them. | Join the room again through your backend to get fresh credentials. See [Connection errors](#connection-errors) for the other reasons. |
| "You appear to be offline…" or "Could not reach the media server…" | The device has no network, or a firewall or proxy blocks the media server. | Check the connection and try again. These attempts do not count toward the join limit. |
| "Unable to connect. Check your credentials and try again." | The room service rejected the credentials, or your create/join backend returned an error. | Check the API username and key on your server, and make sure your create/join adapters pass the room service's response through. For MediaSFU Open, use an address the device can reach — on a physical phone, `localhost` is the phone itself. |
| The camera or microphone never starts | The platform permission is missing or was denied. | Declare the camera and microphone permissions your app needs (see [Platform and release checklist](#platform-and-release-checklist)), then grant access in the device settings. |
| "You must turn on your video before you can start recording" | The recording is set to capture video while your camera is off. | Turn the camera on first, or switch the recording to audio only. The same applies to audio recordings and the microphone. |
| "You can only re-configure recording after pausing it" | Recording settings are locked while a recording is running. | Pause the recording, change the settings, then resume. |
| "You cannot turn off your camera while recording video…" | Turning the camera off would interrupt the recording. | Pause or stop the recording first. |
| A message ending in "Access denied by host." | The host has restricted that action for participants. | Ask the host to change the participant's permissions. |
| "Screen share is not allowed when whiteboard is active" | Screen sharing and the whiteboard cannot run at the same time. | Close the whiteboard, then start screen sharing. |
| Your own Jest test stops with "Cannot use import statement outside a module" | The SDK is written in ES modules, which Jest does not read inside `node_modules`, and a real room needs a phone. | Put a stand-in at the top of the test: `jest.mock('mediasfu-reactnative', () => ({ MediasfuRoom: () => null }));` |

After updating the SDK, delete `android/app/build/generated/assets` (or run `gradlew clean`) before a release build.
Otherwise the app can keep the JavaScript of the version before.

## Documentation

- [Detailed repository guide](README_DETAILED.md)
- [Changelog](CHANGELOG.md)
- [SDK guides and generated API references](https://mediasfu.com/docs/)
- [Complete headless guide](https://mediasfu.com/docs/usage/headless)
- [REST API Sandbox — run GET/POST requests and copy code](https://mediasfu.com/sandbox)
- [Create and manage MediaSFU API keys](https://mediasfu.com/api-keys)
- [Developer Console and room API guide](https://mediasfu.com/documentation)
- [MediaSFU Open — deploy your own media server](https://github.com/MediaSFU/MediaSFUOpen)
- [Expo SDK](https://www.npmjs.com/package/mediasfu-reactnative-expo)

## Working examples

- [MediaSFU QuickStart Apps](https://github.com/MediaSFU/MediaSFU-QuickStart-Apps) — runnable Cloud, MediaSFU Open, custom-prejoin, backend-proxy, and custom-UI examples across SDKs.
- [SpacesTek Initial](https://github.com/MediaSFU/SpacesTekInitial) → [Final](https://github.com/MediaSFU/SpacesTekFinal) → [Advanced](https://github.com/MediaSFU/SpacesTekAdvanced) — a staged path from a starter room to a product-owned Spaces-style experience.
- [MediaSFU Agents](https://github.com/MediaSFU/Agents) — multimodal voice/vision agent starters across supported frameworks.
- [MediaSFU VOIP](https://github.com/MediaSFU/VOIP) — telephony, dialer, room-lifecycle, and agent/human handoff reference clients.

## License

MIT. See [LICENSE](LICENSE).

## Camera simulcast and recording bitrate

Camera simulcast is disabled automatically for `chat` rooms and rooms with a configured capacity of exactly two. This uses the room's configured capacity, not the number of participants currently connected. Larger rooms retain simulcast unless `simulcastOff: true` is supplied.

Single-encoding mode uses the full-resolution camera layer and preserves its bitrate and frame-rate limits. Screen-sharing and audio encodings are unchanged. Enabling recording no longer adds a 20% camera bitrate or initial-bitrate uplift.

The server's join-response `capacity` takes precedence. For servers that omit it, supply `roomCapacity: 2` as a client-side hint. Programmatic room creation also uses `noUIPreJoinOptions.capacity` as the hint. This option does not change server-side capacity or authorization.

```tsx
<MediasfuGeneric simulcastOff={true} roomCapacity={2} />
```
