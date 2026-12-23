/**
 * TURN relay fallback (turn-relay-v1, Nov 2026) through the SDK's transport functions, which delegate to
 * mediasfu-shared. Spec: DSFU2/docs/sdk-parity/README.md §14.
 *
 * react-native-webrtc implements RTCPeerConnection.setConfiguration but not getConfiguration, which mediasoup-client's
 * updateIceServers reads first, so ICE servers cannot change on a live transport. On a device (handler ReactNative106)
 * 'fallback' therefore puts the offered relay into the RTCPeerConnection constructor, as 'always' does, and never asks
 * the server for a relay restart (mediasfu-shared 1.6.1). ICE still prefers direct pairs.
 */
import { EventEmitter } from 'events';
import { signalNewConsumerTransport } from '../src/consumers/signalNewConsumerTransport';
import { createSendTransport } from '../src/consumers/createSendTransport';

const servers = [{ urls: ['turns:turn-ca.mediasfu.com:443?transport=tcp'], username: '1:x', credential: 'c' }];
const params = { id: 'x-1', iceParameters: {}, iceCandidates: [], dtlsParameters: {} };
const flush = async (n = 40) => { for (let i = 0; i < n; i++) { await Promise.resolve(); } };

function fakeTransport(id: string, pc?: any) {
  const transport: any = new EventEmitter();
  Object.assign(transport, { id, closed: false, connectionState: 'new', observer: new EventEmitter() });
  transport.updateIceServers = jest.fn(async () => {});
  transport.restartIce = jest.fn(async () => {});
  transport.close = () => { transport.closed = true; };
  transport.getStats = async () => new Map();
  if (pc) { transport.handler = { _pc: pc }; }
  return transport;
}
function mediaSocket(answer: any) {
  const socket: any = new EventEmitter();
  Object.assign(socket, { id: 'sock-1', connected: true, reports: [], relayRestarts: [] });
  socket.on('createWebRtcTransport', (_req: any, ack: any) => ack(answer));
  socket.on('transport-ice-report', (r: any) => socket.reports.push(r));
  socket.on('transport-restart-ice', (req: any, ack: any) => {
    socket.relayRestarts.push(req);
    ack({ iceParameters: { usernameFragment: 'r' }, iceServers: servers });
  });
  return socket;
}
const setState = (t: any, s: string) => { t.connectionState = s; t.emit('connectionstatechange', s); };

async function consume(answer: any, pc?: any, handlerName?: string) {
  const created: any[] = [];
  const transport = fakeTransport('recv-1', pc);
  if (handlerName) { transport.handler = { ...(transport.handler || {}), name: handlerName }; }
  const nsock = mediaSocket(answer);
  const alerts: any[] = [];
  const parameters: any = {
    device: { handlerName, createRecvTransport: (options: any) => { created.push(options); return transport; } },
    consumingTransports: [], lock_screen: false, updateConsumingTransports() {},
    connectRecvTransport: async () => {}, reorderStreams: async () => {}, showAlert: (a: any) => alerts.push(a),
  };
  parameters.getUpdatedAllParams = () => parameters;
  await signalNewConsumerTransport({ remoteProducerId: 'p1', islevel: '1', nsock, parameters });
  await flush();
  return { created, transport, nsock, alerts };
}
async function send(answer: any, pc?: any, handlerName?: string) {
  const created: any[] = [];
  const transport = fakeTransport('send-1', pc);
  if (handlerName) { transport.handler = { ...(transport.handler || {}), name: handlerName }; }
  const socket = mediaSocket(answer);
  const alerts: any[] = [];
  const parameters: any = {
    islevel: '1', member: 'm', socket,
    device: { loaded: true, handlerName, createSendTransport: (options: any) => { created.push(options); return transport; } },
    transportCreated: false, producerTransport: null,
    updateProducerTransport(t: any) { parameters.producerTransport = t; },
    updateTransportCreated(v: boolean) { parameters.transportCreated = v; },
    connectSendTransport: async () => {}, showAlert: (a: any) => alerts.push(a),
  };
  parameters.getCurrentParams = () => parameters;
  parameters.getUpdatedAllParams = () => parameters;
  await createSendTransport({ option: 'audio', parameters });
  await flush();
  return { created, transport, socket, alerts };
}

// What mediasoup-client's ReactNative106 handler holds on a device: a react-native-webrtc RTCPeerConnection.
const nativePeerConnection = () => ({ setConfiguration: jest.fn() });

describe('TURN relay fallback', () => {
  afterEach(() => jest.useRealTimers());

  it('reads the relay offer beside params: only always mode passes iceServers to the transport', async () => {
    for (const run of [consume, send]) {
      const always = await run({ params, iceServers: servers, iceRelayMode: 'always' });
      expect(always.created[0].iceServers).toEqual(servers);
      const fallback = await run({ params, iceServers: servers, iceRelayMode: 'fallback', iceRelayAfterMs: 8000 });
      expect(fallback.created[0].iceServers).toBeUndefined();
      const older = await run({ params });
      expect(older.created[0]).toEqual(params);
    }
  });

  it('on react-native-webrtc, skips the relay restart and shows the blocked-network message', async () => {
    jest.useFakeTimers();
    const run = await consume({ params, iceServers: servers, iceRelayMode: 'fallback', iceRelayAfterMs: 8000 }, nativePeerConnection());
    setState(run.transport, 'connecting');
    jest.advanceTimersByTime(8000);
    await flush();
    jest.advanceTimersByTime(12000);
    await flush();
    expect(run.nsock.relayRestarts).toEqual([]);
    expect(run.transport.updateIceServers).not.toHaveBeenCalled();
    expect(run.nsock.reports.map((r: any) => r.phase)).toEqual(['unavailable', 'blocked']);
    expect(run.alerts).toHaveLength(1);
    expect(run.alerts[0].message).toMatch(/Your network is blocking the call connection/);
  });

  it('on react-native-webrtc, a direct path that connects late is left alone', async () => {
    jest.useFakeTimers();
    const run = await send({ params, iceServers: servers, iceRelayMode: 'fallback' }, nativePeerConnection());
    setState(run.transport, 'connecting');
    jest.advanceTimersByTime(10000);
    await flush();
    setState(run.transport, 'connected');
    jest.advanceTimersByTime(30000);
    await flush();
    expect(run.socket.relayRestarts).toEqual([]);
    expect(run.alerts).toHaveLength(0);
  });

  it('on a React Native device, fallback mode passes the relay at creation and never asks for a restart', async () => {
    jest.useFakeTimers();
    for (const run of [consume, send]) {
      const r: any = await run({ params, iceServers: servers, iceRelayMode: 'fallback', iceRelayAfterMs: 8000 }, nativePeerConnection(), 'ReactNative106');
      expect(r.created[0].iceServers).toEqual(servers);
      const sock = r.nsock || r.socket;
      setState(r.transport, 'connecting');
      jest.advanceTimersByTime(8000);
      await flush();
      jest.advanceTimersByTime(12000);
      await flush();
      expect(sock.relayRestarts).toEqual([]);
      expect(r.transport.updateIceServers).not.toHaveBeenCalled();
      expect(sock.reports.map((x: any) => x.phase)).toEqual(['blocked']);
    }
  });

  it('on a React Native device, a connection over the relay is reported', async () => {
    jest.useFakeTimers();
    const run = await consume({ params, iceServers: servers, iceRelayMode: 'fallback' }, nativePeerConnection(), 'ReactNative106');
    run.transport.getStats = async () => new Map<string, any>([
      ['P', { id: 'P', type: 'candidate-pair', state: 'succeeded', nominated: true, localCandidateId: 'L' }],
      ['L', { id: 'L', type: 'local-candidate', candidateType: 'relay', protocol: 'udp', relayProtocol: 'tls' }],
    ]);
    setState(run.transport, 'connecting');
    jest.advanceTimersByTime(2000);
    setState(run.transport, 'connected');
    await flush();
    expect(run.nsock.relayRestarts).toEqual([]);
    expect(run.nsock.reports.map((r: any) => [r.phase, r.candidateType, r.relayProtocol])).toEqual([['connected', 'relay', 'tls']]);
    expect(run.alerts).toHaveLength(0);
  });

  it('restarts once through the relay when the peer connection supports it', async () => {
    jest.useFakeTimers();
    const pc = { getConfiguration: () => ({}), setConfiguration: jest.fn() };
    const run = await consume({ params, iceServers: servers, iceRelayMode: 'fallback', iceRelayAfterMs: 8000 }, pc);
    setState(run.transport, 'connecting');
    jest.advanceTimersByTime(8000);
    await flush();
    expect(run.nsock.relayRestarts).toEqual([{ transportId: 'recv-1', relay: true }]);
    expect(run.transport.updateIceServers).toHaveBeenCalledWith({ iceServers: servers });
    expect(run.transport.restartIce).toHaveBeenCalledWith({ iceParameters: { usernameFragment: 'r' } });
  });
});
