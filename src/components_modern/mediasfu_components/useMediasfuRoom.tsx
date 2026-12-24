import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import type { ParticipantMediaState, PreJoinError } from 'mediasfu-shared';
import ModernMediasfuGeneric from './ModernMediasfuGeneric';
import AudioGrid from '../../components/displayComponents/AudioGrid';
import { useMediasfuHeadless } from '../../hooks/useMediasfuHeadless';
import type { MediasfuHeadless } from '../../hooks/useMediasfuHeadless';
import type { MediaStream } from '../../methods/utils/webrtc/webrtc';
import { startOptions, useMergedConfig, useServer } from './roomStart';
import type { RoomStartOptions } from './roomStart';

/** One person, for your own screens. */
export interface RoomPerson extends ParticipantMediaState {
  /** The camera picture, or `null` while it is off. Give its `toURL()` to an `RTCView` as `streamURL`. */
  video: MediaStream | null;
}

export interface MediasfuRoomState extends MediasfuHeadless {
  /** Put this anywhere in your screen, once. It is the connection and everybody's sound; it shows nothing. */
  engine: React.ReactElement;
  /** Everybody in the room, yourself included. */
  people: RoomPerson[];
  /** Why the room could not be created or joined, or `null`. */
  error: PreJoinError | null;
  /** True once this person is out of the room. */
  ended: boolean;
  /** After an error or after leaving: try again. */
  retry: () => void;
}

export type UseMediasfuRoomOptions = RoomStartOptions & { name: string };

/**
 * The same room for your own screens: no screen of ours, and nothing to connect.
 *
 * @example
 * ```tsx
 * const room = useMediasfuRoom({ room: 'p12345678', name: 'ava', server: 'https://your-app.com/api/mediasfu' });
 *
 * return (
 *   <View style={{ flex: 1 }}>
 *     {room.engine}
 *     {room.people.map((person) => <Tile key={person.name} person={person} />)}
 *     <Button title={room.micOn ? 'Mute' : 'Unmute'} onPress={room.controls.toggleMic} />
 *     {room.error && <Text>{room.error.message}</Text>}
 *   </View>
 * );
 * ```
 */
export function useMediasfuRoom(options: UseMediasfuRoomOptions): MediasfuRoomState {
  const { preset, server, credentials, config, onError, onEnded } = options;
  const headless = useMediasfuHeadless();
  const [error, setError] = useState<PreJoinError | null>(null);
  const [ended, setEnded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const merged = useMergedConfig(preset, config);
  const functions = useServer(server, credentials);

  const { updateSourceParameters } = headless;
  const retry = useCallback(() => {
    // From a clean room: nobody of the last call is left in it.
    updateSourceParameters({});
    setError(null);
    setEnded(false);
    setAttempt((count) => count + 1);
  }, [updateSourceParameters]);

  const engine = (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 }}
    >
      {error ? null : (
        <ModernMediasfuGeneric
          key={attempt}
          {...functions}
          credentials={credentials}
          config={merged}
          returnUI={false}
          leaveOnUnmount
          noUIPreJoinOptions={startOptions(options)}
          sourceParameters={headless.sourceParameters}
          updateSourceParameters={headless.updateSourceParameters}
          onMediaChanged={headless.onMediaChanged}
          onPreJoinError={(problem) => {
            setError(problem);
            onError?.(problem);
          }}
          onRoomEnded={() => {
            setEnded(true);
            onEnded?.();
          }}
        />
      )}
      <AudioGrid componentsToRender={headless.audioComponents} />
    </View>
  );

  const people = ended || error ? [] : headless.participants.map((person) => ({
    ...person,
    video: ((person.isSelf
      ? headless.localVideo
      : headless.remoteVideos.find((video) => video.producerId === person.videoProducerId || video.name === person.name)?.stream)
      ?? null) as unknown as MediaStream | null,
  }));

  return { ...headless, engine, people, error, ended, retry };
}

export default useMediasfuRoom;
