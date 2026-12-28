// The sound of a person plays also when nobody carries its id: muted people carry none, and after a change of the
// microphone the server can name an older one. Plays every version of the player. Run: node tests/soundWithoutOwner.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const folder = path.resolve(__dirname, '../src/methods/utils/MiniAudioPlayer');
/** The player as React would call it, with a room that can change; look() is what it does every two seconds. */
const open = (file, os, live, voice) => {
  const state = [];
  let at = 0, look, tree;
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children: children.flat() }),
    useState: (first) => { const i = at++; if (!(i in state)) state[i] = first; return [state[i], (value) => { state[i] = value; }]; },
    useRef: (first) => { const i = at++; if (!(i in state)) state[i] = { current: first }; return state[i]; },
    useEffect: (run) => { if (!look) run(); }, useMemo: (run) => run(), useCallback: (run) => run,
  };
  const shared = { translatedVoiceOf: (id, _live, isOpen) => (voice && isOpen(voice) ? voice : undefined) };
  const stub = new Proxy({}, { get: (_t, name) => (name === '__esModule' ? true : name === 'Platform' ? { OS: os } : name === 'StyleSheet' ? { create: (x) => x } : name === 'default' ? 'default' : String(name)) });
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path.join(folder, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React, esModuleInterop: true } }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, console, process, setInterval: (run) => { look = run; return 1; }, clearInterval() {}, setTimeout, clearTimeout,
    require: (name) => (name === 'react' ? { ...React, default: React, __esModule: true } : name === 'mediasfu-shared' ? shared : stub) });
  live.getUpdatedAllParams = () => live;
  const draw = () => { at = 0; tree = module.exports.default({ stream: { toURL: () => 'x' }, remoteProducerId: 'ama-own', consumer: { rtpReceiver: { getStats: async () => new Map() } }, parameters: live }); };
  const plays = (node = tree) => !!node && typeof node === 'object' && (node.type === 'RTCView' || (node.children || []).some((child) => plays(child)));
  draw();
  return { look: () => { look(); draw(); return plays(); } };
};
const room = (voice) => ({
  participants: [{ id: 'ama-id', name: 'Ama', audioID: 'ama-own', muted: false, videoID: '', islevel: '1' }], eventType: 'conference', meetingDisplayType: 'media',
  consumerTransports: [{ producerId: 'ama-own', consumer: {} }, ...(voice ? [{ producerId: voice, consumer: { paused: false, closed: false } }] : [])],
  breakOutRoomStarted: false, breakOutRoomEnded: false, limitedBreakRoom: [], paginatedStreams: [[]], currentUserPage: 0, activeSounds: [], dispActiveNames: [], updateActiveSounds() {}, updateParticipantAudioDecibels() {}, reUpdateInter() {},
});
for (const [file, os] of [['MiniAudioPlayer.web.tsx', 'web'], ['MiniAudioPlayer.ios.tsx', 'ios'], ['MiniAudioPlayer.android.tsx', 'android'], ['MiniAudioPlayer.tsx', 'web']]) {
  const live = room(), player = open(file, os, live), ama = live.participants[0];
  assert.equal(player.look(), true, `${file}: heard`);
  Object.assign(ama, { muted: true, audioID: '' }); player.look();
  Object.assign(ama, { muted: false, audioID: 'ama-own' });
  assert.equal(player.look(), true, `${file}: heard after unmuting`);
  Object.assign(ama, { audioID: 'ama-older' });
  assert.equal(player.look(), true, `${file}: heard although the server names an older microphone`);
  const other = room('ama-fr'), translated = open(file, os, other, 'ama-fr');
  assert.equal(translated.look(), false, `${file}: the translated voice plays in place of the original`);
  Object.assign(other.participants[0], { audioID: 'ama-older' });
  assert.equal(translated.look(), false, `${file}: and never both`);
  console.log(`ok ${file}`);
}
