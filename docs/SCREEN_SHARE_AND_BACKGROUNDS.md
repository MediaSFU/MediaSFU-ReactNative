# Screen sharing and virtual backgrounds on Android and iOS

`mediasfu-reactnative` can share the phone's screen and put a blur or a picture behind the person on camera. Both run
natively, through react-native-webrtc (124.x), so the local preview, what others see and recordings all match.

| | Android | iOS |
|---|---|---|
| Screen share | MediaProjection, via react-native-webrtc's `mediaProjection` foreground service | ReplayKit Broadcast Upload Extension (whole screen, also outside the app) |
| Screen audio | Not captured | Not captured |
| Blur / picture background | ML Kit selfie segmentation | Vision person segmentation (iOS 15+) |
| Extra setup | None (permissions merge from the SDK) | An extension target and an app group |

The SDK's native code is linked by autolinking. After installing or upgrading the SDK, rebuild the app
(`cd ios && pod install`, then build; Android: a normal Gradle build). Until the app is rebuilt, the SDK reports both
features as unavailable and keeps working without them.

Web builds (React Native Web) keep using the browser's `getDisplayMedia`; nothing here changes them.

---

## Android

Nothing to add for most apps. The SDK's manifest adds:

```xml
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />
```

react-native-webrtc declares the `MediaProjectionService` (type `mediaProjection`). The SDK switches that service on at
start-up, so it starts after the user accepts the system "Start recording or casting?" prompt and before capture
begins, as Android 14 requires. A notification shows while sharing; the user can stop from it.

**Google Play.** Apps that target Android 14+ and declare `FOREGROUND_SERVICE_MEDIA_PROJECTION` fill in the
foreground-service declaration in Play Console (App content → Foreground service permissions), usually with a short
video of screen sharing.

**Not sharing the screen at all?** Remove the permission in your app's `AndroidManifest.xml`. The Share Screen button
then shows "Screen sharing is not set up in this app build." instead of starting:

```xml
<manifest xmlns:tools="http://schemas.android.com/tools" ...>
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" tools:node="remove" />
</manifest>
```

**Leaving virtual backgrounds out.** The ML Kit model adds about 4.5 MB. To drop it, add to `android/gradle.properties`:

```properties
mediasfuVirtualBackground=false
```

---

## iOS

iOS shares the screen through a Broadcast Upload Extension: a small second target in your app. It sends frames to the
app over a socket inside a shared app group. The SDK ships the extension's sources in
`node_modules/mediasfu-reactnative/native/ios/BroadcastExtension`.

### 1. Create the extension target

1. In Xcode: **File → New → Target… → Broadcast Upload Extension**. Name it, for example, `MediaSFUBroadcast`.
   Untick "Include UI Extension". When Xcode asks to activate the scheme, choose **Cancel**.
2. Delete the `SampleHandler.swift` Xcode generated, then add these files from
   `node_modules/mediasfu-reactnative/native/ios/BroadcastExtension` to the extension target (drag them in, tick
   only the extension target, "Copy items if needed" on):
   `SampleHandler.swift`, `BroadcastSocketConnection.swift`, `BroadcastSampleUploader.swift`,
   `DarwinNotifications.swift`.
3. Set the extension's deployment target to iOS 14.0 or later, and check that its bundle id is the app's id plus a
   suffix, for example `com.example.app.MediaSFUBroadcast`.

### 2. Add an app group to both targets

In **Signing & Capabilities**, add **App Groups** to the app target *and* the extension target, with the same group,
for example `group.com.example.app.mediasfu`. (Register it in your Apple Developer account if Xcode does not.)

### 3. Info.plist keys

App target `Info.plist`:

```xml
<key>RTCAppGroupIdentifier</key>
<string>group.com.example.app.mediasfu</string>
<key>RTCScreenSharingExtension</key>
<string>com.example.app.MediaSFUBroadcast</string>
```

Extension `Info.plist`: add the same `RTCAppGroupIdentifier`, and make sure `NSExtension` reads:

```xml
<key>RTCAppGroupIdentifier</key>
<string>group.com.example.app.mediasfu</string>
<key>NSExtension</key>
<dict>
  <key>NSExtensionPointIdentifier</key>
  <string>com.apple.broadcast-services-upload</string>
  <key>NSExtensionPrincipalClass</key>
  <string>$(PRODUCT_MODULE_NAME).SampleHandler</string>
  <key>RPBroadcastProcessMode</key>
  <string>RPBroadcastProcessModeSampleBuffer</string>
</dict>
```

(The SDK's `BroadcastExtension/Info.plist` is a complete template; replace `MEDIASFU_APP_GROUP` with your group.)

### 4. Keep the call alive in the background

While the system broadcast runs, the user is often in another app. Keep `audio` in `UIBackgroundModes` (most call apps
already have it) so the app keeps sending.

### How it behaves

- Tapping **Share Screen** opens the system broadcast sheet with your extension preselected. After the 3-second
  countdown, the screen is published like any other screen share.
- Dismissing the sheet without starting cancels quietly.
- Stopping from the app ends the broadcast; stopping from Control Center or the red status pill ends the share in the
  room.
- If something is missing, `getNativeMediaCapabilities()` says what (`screenCaptureIssue`), for example "The
  broadcast extension … is not embedded in the app".

Custom UIs built on the headless hook render `<NativeScreenCaptureHost />` once; it holds the hidden broadcast picker.
The prebuilt `Mediasfu*` rooms already include it.

## What the sharer sees (Android and iOS)

While the phone shares its screen, the sharer's main stage shows a "You're sharing your screen" panel rather than a
live preview of their own screen (which repeats itself like a tunnel and hides the room). The panel says what is
shared, shows how long the share has run and has a **Stop sharing** button. The rest of the room stays in the strip
beside or below it. Annotating a share keeps the live preview.

```ts
import { setScreenShareSelfPreview } from 'mediasfu-reactnative';

setScreenShareSelfPreview(true); // show the sharer their own screen instead of the panel
```

`ScreenShareSelfPanel` is exported for custom layouts (`isDarkMode`, `startedAt`, `onStop`, `sharingLabel`, `detail`);
`getScreenShareStartedAt()` gives the start time of the current share.

---

## Expo

Use **mediasfu-reactnative-expo** and its config plugin, which does all of the above (extension target, app group,
Info.plist keys, Android permissions):

```json
{ "expo": { "plugins": ["mediasfu-reactnative-expo"] } }
```

Then `npx expo prebuild` and a development build (`npx expo run:ios`, `eas build`). **Expo Go cannot share the screen
or run virtual backgrounds**: it cannot load the SDK's native code. See that package's guide.

---

## Virtual backgrounds

In a room: **Settings → Virtual Background**. The sheet shows your camera with the effect applied and offers None,
Light blur, Blur and six pictures. The choice applies at once and follows the camera when it is switched or turned off
and on again.

From code:

```ts
import {
  applyNativeVirtualBackground,
  clearNativeVirtualBackground,
  isNativeVirtualBackgroundSupported,
} from 'mediasfu-reactnative';

if (await isNativeVirtualBackgroundSupported()) {
  await applyNativeVirtualBackground({ stream: localStreamVideo, options: { mode: 'blur', blurRadius: 12 } });
  await applyNativeVirtualBackground({
    stream: localStreamVideo,
    options: { mode: 'image', imageUri: 'https://example.com/office.jpg' },
  });
  await clearNativeVirtualBackground({ stream: localStreamVideo });
}
```

`imageUri` takes `https://`, `file://`, a `data:image/...;base64,` URI, or
`Image.resolveAssetSource(require('./bg.jpg')).uri` for a bundled picture. `confidence` (0–1, default 0.6) moves the
person/background edge. Your own pictures in the sheet: pass `images` to `BackgroundModal` / `ModernBackgroundModal`
through `uiOverrides`.

Under the hood the SDK registers a react-native-webrtc video effect named `mediasfu-background`
(`track._setVideoEffects(['mediasfu-background'])`). It works on camera tracks only.

## Your own capture instead

`uiOverrides.screenCapture` still replaces the built-in capture on every platform, for example to add system audio
with your own native code. See `src/consumers/screenCapture.ts`.
