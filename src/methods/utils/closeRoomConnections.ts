type Closable = { close?: () => unknown } | null | undefined;
type Line = { removeAllListeners?: () => unknown; disconnect?: () => unknown } | null | undefined;
type Tracks = { getTracks?: () => Array<{ stop?: () => unknown }> };

/** One part that is closed already, or can't be closed, must not keep the others open. */
const quietly = (run: () => unknown): void => {
  try {
    run();
  } catch {
    // Closed already.
  }
};

/**
 * Stops the microphone, the camera and every connection of a room, at once. Nobody waits for the media server, because
 * the screen of the room is already gone. The listeners go first: the room's own answer to a lost connection would turn
 * the camera on or off again.
 */
export const closeRoomConnections = ({ streams, producers, transports, sockets }: {
  /** Media streams, the browser's or the phone's. */
  streams: Array<object | null | undefined>;
  producers: Closable[];
  transports: Closable[];
  sockets: Line[];
}): void => {
  sockets.forEach((socket) => quietly(() => socket?.removeAllListeners?.()));
  streams.forEach((stream) => quietly(() => (stream as Tracks | undefined)?.getTracks?.().forEach((track) => quietly(() => track.stop?.()))));
  producers.forEach((producer) => quietly(() => producer?.close?.()));
  transports.forEach((transport) => quietly(() => transport?.close?.()));
  sockets.forEach((socket) => quietly(() => socket?.disconnect?.()));
};
