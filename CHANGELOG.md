# Changelog

## 2.12.1 — 2026-12-30

No change is needed in your app.

- **Screen sharing asks at the right moment, in the web version of your app.** Safari opens its picker only directly in a tap, so there the picker comes first; the screen is sent once the room allows it.
- **Clear words when it can't start:** the message says whether the browser can't share the screen, or asks for one more tap.

## 2.12.0 — 2026-12-23

- **A room in one line.** `<MediasfuRoom room="p12345678" name="ava" server="https://your-app.com/api/mediasfu" />` joins at once, shows what is happening before and after the call, and keeps your key on your server. Leave out `room` to create one, leave out `name` for the form. `preset` picks a call, meeting, webinar, broadcast or audio room.
- **`config` for the usual changes:** your logo (also `require('./logo.png')`), two colors, the buttons to hide, light or dark, and whether the microphone and camera start on. It works on `MediasfuRoom`, `ModernMediasfuGeneric` and `MediasfuGeneric`. Without it, nothing looks different.
- **At home on a phone.** A room with `config` keeps clear of the notch and the home bar, moves the form and the chat above the keyboard, and on Android the back button closes an open window first and asks before leaving.
- **`useMediasfuRoom` for your own screens:** the people, their video, the controls and the error in one hook, with nothing to connect.
- **A failed join is reported as one.** When the media server refuses or can't be reached, `onPreJoinError` now runs, with the server's code and status when it sent them, and `onRoomEnded` does not. This holds for all the rooms: Generic, Conference, Webinar, Broadcast and Chat.
- **Leaving the screen leaves the call.** When your app takes `MediasfuRoom`, or the `engine` of `useMediasfuRoom`, off the screen, the microphone, the camera and the connection stop, and the others see it at once. A host who leaves this way does not end the room. `ModernMediasfuGeneric` and `MediasfuGeneric` do it with the new option `leaveOnUnmount`.
- **A new React Native 0.89 app builds for Android with the install line.** `react-native-image-picker` 7 stopped the build there ("compile against version 36"). The line now installs version 8; version 7 still works in the apps that have it.
- **Draw the Create / Join form yourself:** `PreJoinPage` takes `renderForm` and `prefill`; the requests stay its own.
- **You are told why a room did not start.** The new option `onPreJoinError` says what went wrong when a room could not be created or joined. Before, an app without our form got no message at all. Without a listener, the reason goes to the console.
- **You are told when the call is over.** The new option `onRoomEnded` runs once when this person is out of the room: they left, were removed, or the room ended.
- **The end is the end.** Without our screens and with a room to create, a new room used to start as soon as the last one ended, and it was billed. Now nothing starts by itself. To start again, render the room again (with a new `key`). An app that joins a room and does not use `onRoomEnded` comes back in, as before. The same holds for `autoProceedPreJoin`: after the call, the form waits.
- **No message about a lost connection when you leave.** An app with `onRoomEnded` says goodbye itself, so "You have been disconnected from the session." now shows only when the connection is really lost.
- **No endless loading screen** when your own join function throws, or when the server at `localLink` is not reached.
- **`localLink` with `noUIPreJoinOptions` starts by itself** once your server is connected, and creates the room type you asked for.
- **Clear hints while you build.** The console now says when the API key is missing or still a placeholder, when a room without our form was given nothing to start, and when the first page does not match the options.
- **Explanations in your editor.** Every option of the rooms now has one.
- **Every create is its own room.** Two hosts with the same name who start a room in the same minute no longer land in one room. When the connection drops before the answer arrives, trying again gives you the room that was already made, not a second one. For retries of your own, `createRoomOnMediaSFU` takes an optional `idempotencyKey`: the same key returns the same room for 24 hours.
- **React Native 0.87, 0.88 and 0.89.** 0.82 to 0.86 stay as they were.
- **An install that starts.** npm now takes a version of `mediasoup-client` that React Native can read. Before, a new app stopped at "Export namespace should be first transformed". If your `package.json` asks for 3.28 or newer, change it to `~3.27.2`.
- **A shorter install.** A phone app no longer has to install `react-dom` or any web package.
- Requires `mediasfu-shared` 1.9.1.
- **A call survives a longer gap in the network.** When the media connection is lost, the SDK now keeps trying to bring it back for up to ten minutes, instead of about 30 seconds. After about a minute the person sees "Connection lost. Others may not hear or see you. Reconnecting...", and "You are connected again." when it is back. Nobody has to join again.
- **A recording can be paused while the camera or microphone is off.** Resuming still asks for it.
- **A microphone, camera or screen turned on before the room is ready is no longer lost.** It is sent as soon as you are in, and shows as on only then. When it cannot be sent, you are told.
- **When separate groups end, everybody hears everybody again.**
- **Whoever is muted when groups begin or end is heard as soon as they unmute.**
- **Whoever changes their microphone stays audible** when they mute and unmute afterwards.
- **While groups run, you go on hearing a translated speaker of your group.**
- **With captions only, a translated speaker is heard in their own voice.**
- **When a speaker turns translation off, their translated voice ends** and their own voice is heard again.
- **The host is heard in the main room** when groups are started a second time after the host had visited one.

## 2.11.0 — 2026-12-11

- Requires `mediasfu-shared` 1.8.0. The exports below come from it.
- **Choose who signs while the room runs.** `updateSignAssistSignersOnMediaSFU({ roomName, signers, apiUserName, apiKey })` changes whose signing is read; a guest can be named before joining.
- **Choose the sign language.** `signAssist.signLanguage` on create, and `getSignAssistLanguagesOnMediaSFU` for the languages MediaSFU offers now. The create answer and the status read carry `signLanguage`, `signLanguageLabel` and `readsSigning`. A language with `readsSigning: false` is avatar only. New refusal code `SIGN_LANGUAGE_NOT_SUPPORTED`.
- **Choose the language readings come out in.** `signAssist.outputLanguage` on create, and `updateSignAssistOutputLanguageOnMediaSFU` while the room runs, set the language of the captions and voice from signing (`''` is English). The create answer and the status read carry `outputLanguage`. New refusal codes `SIGN_ASSIST_LANGUAGE_UNSUPPORTED` and `SIGN_ASSIST_LANGUAGE_UNAVAILABLE`. Servers without it are unaffected.
- **Personal sign assist.** `requestPersonalSignAssistOnMediaSFU` and `getPersonalSignAssistOnMediaSFU` let a participant turn on "Sign for me" (an avatar only they see) and "Caption my signing" for themself, with their own room credential and no API key. `readSignAvatarView` reads the private avatar's frames.

## 2.10.0 — 2026-12-04

- Requires `mediasfu-shared` 1.7.0.
- **Sign-language assistant on new rooms.** `CreateMediaSFURoomOptions` types `signAssist`: `true` (read the host's signing) or `{ signers, avatar, voice, required }`. The create answer's `signAssist` says whether the assistant is joining, with its per-minute rate, or why it could not come. It runs on MediaSFU Cloud rooms created with the account's API key and is paid from the account's sign credit.
- **Read or stop the assistant.** New exports from `mediasfu-shared`: `getSignAssistOnMediaSFU` (state, minutes and charge so far, and a caption stream for your own player) and `stopSignAssistOnMediaSFU`, plus the `SignAssist*` types.
- **Refused creates keep the server's reason.** A refused `createRoomOnMediaSFU` call returns the server's `code` (for example `SIGN_CREDITS_REQUIRED`) and the HTTP `status` beside the same `error` message.
- **Send new server fields and read the whole reply.** Room create and join options take `extra`: fields sent as they are beside the typed ones, so a field MediaSFU adds later works without an SDK update. A typed field that is set wins, and `extra` can never set `action`, `userName`, `meetingID` or the credentials. Every create, join and sign assist result now also has `raw`, the server's whole JSON reply, on success and on refusal; `data` is unchanged. A refused join keeps the server's `code` and the HTTP `status`, as a refused create does.
- **A warning before an empty call ends.** When people are in a room but nobody has shared audio or video for 15 minutes, everyone now sees "This room ends in 5:00 unless someone shares audio or video." (chat rooms included) before the server ends it. Turning on a microphone, camera or screen share keeps the room open.
- **Calls on blocked networks now connect on phones.** On a network that blocks the ports media normally uses, the TURN relay offered by the media server is now in place from the start, because react-native-webrtc cannot add it to a connection that is already running. Before, the relay was never used on phones and the participant only saw the blocked-network message. Direct connections are still preferred, so the relay carries media only when they fail.

## 2.9.0 — 2026-11-29

- Includes everything in 2.8.0.
- **Native screen sharing on Android and iOS.** The Share Screen button now shares the phone's screen. Android uses MediaProjection: the SDK switches on react-native-webrtc's `mediaProjection` foreground service, which starts after the user accepts the system prompt and before capture begins (Android 14). iOS uses a ReplayKit Broadcast Upload Extension that sends frames to the app through a shared app group; its sources ship in `native/ios/BroadcastExtension`. Cancelling the system prompt or sheet cancels quietly; stopping from the notification, Control Center or the status pill ends the share in the room. Screen audio is not captured on either platform. `uiOverrides.screenCapture` still replaces the built-in capture.
- **Virtual backgrounds on Android and iOS.** Settings → Virtual Background opens a live preview with None, Light blur, Blur and six pictures (the web SDK's set). The effect runs inside the capture pipeline (ML Kit selfie segmentation on Android, Vision person segmentation on iOS 15+), so preview, published video and recordings match, and it follows the camera through switches and restarts. New exports: `applyNativeVirtualBackground`, `clearNativeVirtualBackground`, `isNativeVirtualBackgroundSupported`, `getNativeVirtualBackground`, `NativeBackgroundPicker`, `DEFAULT_BACKGROUND_IMAGES`.
- **"You're sharing your screen" panel.** While the phone shares its screen, the sharer's main stage shows a panel instead of a live preview of their own screen, which repeats itself like a tunnel and hides the room. It says what is shared, shows a running timer, and has a red **Stop sharing** button. `setScreenShareSelfPreview(true)` brings the live preview back. Annotating a share keeps the live preview. New exports: `ScreenShareSelfPanel`, `setScreenShareSelfPreview`, `shouldShowScreenShareSelfPanel`, `getScreenShareStartedAt`.
- **The SDK now has native code** (`native/android`, `native/ios`, `mediasfu-reactnative.podspec`, linked by autolinking). Rebuild the app after upgrading (`pod install` on iOS). Until then, or in builds without it, both features report themselves unavailable and nothing else changes. New exports: `getNativeMediaCapabilities`, `NativeScreenCaptureHost`, `createNativeScreenCapture`, `getNativeScreenCapture`.
- Android: the SDK's manifest adds `FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_MEDIA_PROJECTION`. `mediasfuVirtualBackground=false` in gradle.properties leaves the ML Kit model (about 4.5 MB) out.
- Setup guide: `docs/SCREEN_SHARE_AND_BACKGROUNDS.md`.

## 2.8.0 — 2026-11-29

- Requires `mediasfu-shared` 1.6.0.
- **Breakout room timers.** Hosts can give breakout rooms a length when starting them (the breakout modal (classic and modern): a timer choice before the start; while rooms run, the time left and **+5 min**). The server owns the deadline and ends the rooms itself. Participants see the time left next to their own room in the pagination, "Returning to the main room in 60 seconds" one minute before the end, and "Breakout rooms have ended: time is up" when the timer ends them. New exports: BreakoutTimerControls, BreakoutCountdown and useBreakoutCountdown.
- **Participants open their own breakout room.** When rooms start, or a participant is moved while they run, their view goes to their room's page instead of staying on the main room. When rooms end, it returns to the first page. A reconnecting host gets their current room back.
- **The display type survives breakouts.** It is kept when the host starts rooms and restored when they end.
- **Room plans are checked with the server's reasons**, for example "ann is in both Room 1 and Room 2" or "Room 1 has more than 2 participants". An edit of running rooms may leave a room empty.
- Video quality tiers are matched in any case, so a "qnhd" room gets the QnHD frame rate, capture size and bitrate.

## 2.7.0 — 2026-11-12

- Requires `mediasfu-shared` 1.5.0 or later.
- **Joined from another device.** When the same person joins the room again elsewhere (another phone, a browser tab, or this app opened again), this device now shows "You joined from another tab or device." with **Use this one** and **Close**, instead of a generic disconnect, and never rejoins on its own. The disconnect that follows shows no extra alert. **Use this one** reconnects with the credentials this connection used. All five room components (Generic, Broadcast, Chat, Conference, Webinar) handle it.
- **Rejoin after an app restart.** `createRoomOnMediaSFU` and `joinRoomOnMediaSFU` keep the room credential in AsyncStorage for 24 hours (per room and name), so joining again after a restart rejoins as the same participant instead of failing with "Name is already taken". Use `setRejoinCredentialStorage` to pick another store.
- New exports: `sessionReplaced` (React Native dialog), `configureRejoinCredentialStorage`, and from `mediasfu-shared`: `wasSessionReplaced`, `clearSessionReplaced`, `SESSION_REPLACED_MESSAGE`, `rememberRejoinCredential`, `readRejoinCredential`, `readRejoinCredentialAsync`, `forgetRejoinCredential`, `setRejoinCredentialStorage`, `createMemoryRejoinCredentialStorage`.

## 2.6.1 — 2026-10-27

- Requires `mediasfu-shared` 1.4.1 or later.
- **Camera bitrates are set by MediaSFU.** The `videoBitrateProfile` option added in 2.6.0 is removed; camera bitrates follow the room's quality tier. Apps that still pass it are unaffected: the value is ignored.

## 2.6.0 — 2026-10-27

- Requires `mediasfu-shared` 1.4.0 or later.
- **Leaner camera bitrates.** Rooms now use camera bitrates sized for webcam content at each tier's frame rate (HD 2.25×, FHD 3× the SD ladder instead of 4× and 8×). This lowers bandwidth and cost and holds up better on weak links.
- **Smarter language pickers.** The translation settings modal groups listener languages by measured quality (natural voice, captions with a basic voice, captions only) and marks speaker languages as supported, beta or not offered. Ratings follow the room's preset, or a custom `{ stt, llm, tts }` stack passed as `languageCapabilityStack`.
- **From `mediasfu-shared` 1.4.0:** HLS playback failover (`getHlsPlaybackCandidates`, `fallbackSources` on `attachPlayback`), and leaving a room no longer throws when the disconnect handler mutes a stream that is already gone.

## 2.5.2 — 2026-10-18

- **Readable names on camera-off tiles.** Grid tiles for members with no camera or microphone (mini cards) now show the member's `displayName`, like video and audio cards already do, falling back to the member name. A room creator who set a display name no longer appears to others as their user name.

## 2.5.1 — 2026-10-14

- Requires `mediasfu-shared` 1.3.2 or later.
- **Unmute in audio-only rooms.** The microphone could not be turned on in rooms created with `mediaType: "audio"` (it showed a camera message). Audio-only rooms now only block cameras.
- **Readable names.** Video and audio cards, participant lists and the join notice show a member's `displayName` when the room has one, falling back to the member name.
- **Waiting rooms for API rooms** through `mediasfu-shared`'s `joinRoomOnMediaSFU`: a guest waits until the host lets them in.
- New room-create options: `region` (`asia`, `europe`, `us`, `general`), `regionStrict` (refuse instead of placing the room in another region) and `waitRoom`. Servers that do not support them ignore them.

## 2.5.0 — 2026-10-09

- Requires `mediasfu-shared` 1.3.0 or later.
- Screen-share audio: participants hear the sound of a shared tab or screen through a separate
  `<name> · Screen audio` card that appears while sound plays. It never counts as the sharer speaking, and tapping the
  card mutes it on that device only. New exports: `ScreenAudioPlayer`, `ScreenAudioPrompt`, `toggleScreenAudio`,
  `isScreenAudioProducer`.
- React Native web builds in Chrome, Edge, Opera or Brave on desktop can share screen audio, asking
  **Share audio too?** first. Room parameters add `updateScreenAudioMode('ask' | 'always' | 'never')` and
  `updateScreenAudioEnabled`. Android and iOS apps hear screen audio but do not share it.
- New streams from a busy media node are taken from its backup node when the room has one, as the server directs.
- Clear join errors: `connectSocket` rejects with a `MediaSocketConnectError` (`phase`, `reason`, `stage`,
  `elapsedMs`, `online`, `retryable`), and the welcome and pre-join pages show the reason, for example rejected
  credentials or an account without meeting minutes. Refusals that cannot succeed are not retried, and offline or
  unreachable-server attempts no longer count toward the ten-attempt join limit. New exports:
  `describeMediaSocketError`, `isRetryableMediaSocketError`, `isMediaSocketConnectError`.
- `MiniAudio` accepts optional `onPress` and `accessibilityLabel` props.
- Bring your own screen capture: `uiOverrides.screenCapture` (a `getDisplayMedia`-style function or
  `{ getDisplayMedia, supportsAudio, onStop }`) lets Android and iOS apps share the screen with their own native
  capture; the SDK publishes the returned stream as a normal screen share. `uiOverrides.startShareScreen` replaces or
  wraps the whole start flow. Without either, behaviour is unchanged.

## 2.4.6 — 2026-09-30

- Disable camera simulcast automatically for chat and capacity-two rooms, with an explicit `simulcastOff` opt-out for larger rooms and an optional `roomCapacity` hint.
- Preserve full-resolution encoder limits in single-encoding mode and restore the original preset for later room updates.
- Remove the recording-only 20% camera bitrate and initial-bitrate uplift; screen-sharing and audio presets are unchanged.


## 2.4.4 — 2026-09-21

- Requires `mediasfu-shared` 1.2.3 or later so failed and disconnected consume sockets are disposed and reconnects no longer require an app restart.
- Native virtual backgrounds remain intentionally separate from the browser canvas compositor; no unsupported blur control is exposed.

## 2.4.3 — 2026-09-16

- Requires `mediasfu-shared` 1.2.2 or later. That release reports the room layout to the recording service as soon as a recording starts, instead of waiting for the next participant or screen change.
