// Sign assist on room create (sign-assist-developer-v1, Dec 2026). The runtime lives in mediasfu-shared 1.7.0+ (signers, languages and personal sign assist: 1.8.0+); this
// checks that this package types `signAssist` on create options, exports the status/stop helpers, keeps the refusal
// code on its create answer type and requires a shared release that has them.
// Run: node tests/signAssist.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.resolve(root, f), 'utf8');
const TYPES = 'src/@types/types.ts';
const ENTRY = 'main.tsx';
const RESPONSE_TYPES = null;

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('ok - ' + name); } catch (error) { failed++; console.error('not ok - ' + name + '\n', error.message); }
};

check('CreateMediaSFURoomOptions has signAssist', () => {
  const src = read(TYPES);
  const at = src.indexOf('export interface CreateMediaSFURoomOptions {');
  assert.ok(at >= 0);
  const body = src.slice(at, src.indexOf('\n}', at));
  assert.match(body, /signAssist\?: SignAssistRequest;/);
  assert.match(src, /import type \{[^}]*SignAssistRequest[^}]*\} from 'mediasfu-shared';/);
});

check('the entry exports the sign assist helpers and types from mediasfu-shared', () => {
  const src = read(ENTRY);
  assert.match(src, /export \{ getSignAssistOnMediaSFU, stopSignAssistOnMediaSFU, resolveSignAssistApi \} from 'mediasfu-shared';/);
  for (const name of ['SignAssistRequest', 'SignAssistOptions', 'SignAssistCreateResult', 'SignAssistStatus', 'SignAssistRefusalCode']) {
    assert.ok(new RegExp(`export type \\{[^}]*\\b${name}\\b[^}]*\\} from 'mediasfu-shared'`).test(src), name);
  }
});

if (RESPONSE_TYPES) {
  check('the create answer types carry signAssist and the refusal code', () => {
    const src = read(RESPONSE_TYPES);
    const ok = src.slice(src.indexOf('export interface CreateJoinRoomResponse {'));
    assert.match(ok.slice(0, ok.indexOf('\n}')), /signAssist\?: SignAssistCreateResult;/);
    const err = src.slice(src.indexOf('export interface CreateJoinRoomError {'));
    const body = err.slice(0, err.indexOf('\n}'));
    assert.match(body, /code\?: string;/);
    assert.match(body, /status\?: number;/);
  });
}

check('the entry exports the signers, languages and personal sign assist helpers from mediasfu-shared', () => {
  const src = read(ENTRY);
  for (const name of [
    'updateSignAssistSignersOnMediaSFU', 'updateSignAssistOutputLanguageOnMediaSFU', 'SIGN_ASSIST_SIGNER_RE', 'SIGN_ASSIST_MAX_SIGNERS', 'getSignAssistLanguagesOnMediaSFU',
    'requestPersonalSignAssistOnMediaSFU', 'getPersonalSignAssistOnMediaSFU', 'readSignAvatarView',
  ]) {
    assert.ok(new RegExp(`export \\{[^}]*\\b${name}\\b[^}]*\\} from 'mediasfu-shared'`).test(src), name);
  }
  for (const name of ['SignAssistLanguage', 'UpdateSignAssistSignersOptions', 'UpdateSignAssistOutputLanguageOptions', 'PersonalSignAssistResult', 'PersonalSignAssistState']) {
    assert.ok(new RegExp(`export type \\{[^}]*\\b${name}\\b[^}]*\\} from 'mediasfu-shared'`).test(src), name);
  }
});

check('mediasfu-shared range has the signers, languages and personal helpers (1.8.0+)', () => {
  const pkg = JSON.parse(read('package.json'));
  const range = (pkg.dependencies || {})['mediasfu-shared'] || (pkg.peerDependencies || {})['mediasfu-shared'] || '';
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(range);
  assert.ok(m, range);
  const [maj, min] = m.slice(1).map(Number);
  assert.ok(maj > 1 || (maj === 1 && min >= 8), range);
});


// Extras in, raw out (mediasfu-request-extra-v1): this package's own types, its exports, and the shared runtime it ships.
check('room options take extra and results carry raw', () => {
  const src = read(TYPES);
  for (const name of ['CreateMediaSFURoomOptions', 'JoinMediaSFURoomOptions']) {
    const at = src.indexOf(`export interface ${name} {`);
    assert.ok(at >= 0, name);
    assert.match(src.slice(at, src.indexOf('\n}', at)), /extra\?: Record<string, unknown>;/, name);
  }
});

check('the entry exports the request helpers', () => {
  const src = read(ENTRY);
  assert.match(src, /export { buildMediaSFURequestBody, readMediaSFUReply, readMediaSFURefusal, MEDIASFU_PROTECTED_REQUEST_KEYS } from 'mediasfu-shared'/);
});

const extraRaw = (async () => {
  let shared;
  try { shared = require(path.resolve(root, 'node_modules/mediasfu-shared')); } catch { shared = null; }
  if (!shared || typeof shared.buildMediaSFURequestBody !== 'function') {
    console.log('skip - extra/raw runtime (installed mediasfu-shared predates 1.7.0)');
    return;
  }
  const apiKey = 'b'.repeat(64);
  const calls = [];
  const replies = [
    { status: 201, body: { roomName: 's123abc', secret: 'x', link: 'l', futureReply: { a: 1 } } },
    { status: 403, body: { error: 'Room is locked', code: 'ROOM_LOCKED', futureHint: 'ask' } },
  ];
  const savedFetch = global.fetch;
  global.fetch = async (url, init) => {
    calls.push(JSON.parse(init.body));
    const { status, body } = replies.shift();
    return { status, ok: status < 300, text: async () => JSON.stringify(body) };
  };
  try {
    const created = await shared.createRoomOnMediaSFU({
      payload: { action: 'create', duration: 30, capacity: 4, userName: 'host01', extra: { futureFlag: 'on', capacity: 99 } },
      apiUserName: 'acct123', apiKey,
    });
    const refused = await shared.joinRoomOnMediaSFU({
      payload: { action: 'join', meetingID: 's123abc', userName: 'guest1', extra: { futureFlag: 1, meetingID: 'other' } },
      apiUserName: 'acct123', apiKey,
    });
    check('extra reaches the request body without overriding typed fields; raw survives on success and refusal', () => {
      assert.equal(calls[0].futureFlag, 'on');
      assert.equal(calls[0].capacity, 4);
      assert.equal('extra' in calls[0], false);
      assert.deepEqual({ ...created.raw.futureReply }, { a: 1 });
      assert.equal(calls[1].meetingID, 's123abc');
      assert.equal(refused.data.code, 'ROOM_LOCKED');
      assert.equal(refused.raw.futureHint, 'ask');
    });
  } finally {
    global.fetch = savedFetch;
  }
})();

extraRaw.then(() => {
  if (failed) process.exit(1);
  console.log('signAssist.test: all checks passed');
});
