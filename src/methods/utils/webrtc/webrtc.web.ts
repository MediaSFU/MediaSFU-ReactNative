import React from 'react';
import { StyleSheet } from 'react-native';

// The browser has WebRTC itself; only the video element and three small names are ours. Written here so that a phone app
// does not have to install the web packages (react-native-web, react-dom).
const browser: any = typeof window === 'undefined' ? {} : window;
const browserNavigator: any = typeof navigator === 'undefined' ? {} : navigator;

export const MediaStream: any = browser.MediaStream;
export const MediaStreamTrack: any = browser.MediaStreamTrack;
export const mediaDevices: any = browserNavigator.mediaDevices;

if (MediaStream && !MediaStream.prototype.release) {
  MediaStream.prototype.release = function release() {
    this.getTracks().forEach((track: any) => track.stop());
  };
}

if (MediaStreamTrack && !MediaStreamTrack.prototype._switchCamera) {
  MediaStreamTrack.prototype._switchCamera = function switchCamera() {
    console.warn('_switchCamera is not implemented on web.');
  };
}

export function registerGlobals(): void {
  if (typeof window !== 'undefined') {
    browser.mediaDevices = browserNavigator.mediaDevices;
    browser.permissions = browserNavigator.permissions;
  }
}

/** Shows `stream` in a `<video>`; every other prop goes to that element. */
export const RTCView: any = ({ stream, style, ...props }: any) => {
  const video = React.useRef<any>(null);
  React.useEffect(() => {
    if (stream && video.current && video.current.srcObject !== stream) {
      video.current.srcObject = stream;
    }
  }, [stream]);

  return React.createElement('video', {
    ref: video,
    autoPlay: true,
    playsInline: true,
    ...props,
    style: { ...(StyleSheet.flatten(style ?? { flex: 1 }) as object) },
  });
};
