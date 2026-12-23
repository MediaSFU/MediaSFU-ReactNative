import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

// The browser build has its own video element, so a phone app needs no web packages.
test('RTCView shows the stream in a video element and follows a new stream', () => {
  const g = global as any;
  const had = { window: g.window, navigator: g.navigator };
  class FakeStream { tracks = [{ stop: jest.fn() }]; getTracks() { return this.tracks; } }
  g.window = Object.assign(g.window || {}, { MediaStream: FakeStream, MediaStreamTrack: class {} });
  const web = require('../src/methods/utils/webrtc/webrtc.web');
  const first: any = new web.MediaStream();
  const second: any = new web.MediaStream();
  const element: any = {};
  let view: any;
  act(() => { view = TestRenderer.create(<web.RTCView stream={first} style={[{ width: 10 }, { height: 20 }]} />, { createNodeMock: () => element }); });
  const video = view.root.findByType('video');
  expect(element.srcObject).toBe(first);
  expect(video.props).toMatchObject({ autoPlay: true, playsInline: true, style: { width: 10, height: 20 } });
  act(() => view.update(<web.RTCView stream={second} />));
  expect(element.srcObject).toBe(second);
  first.release();
  expect(first.tracks[0].stop).toHaveBeenCalled();
  act(() => view.unmount());
  g.window = had.window;
});
