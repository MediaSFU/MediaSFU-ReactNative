import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PreJoinError } from 'mediasfu-shared';
import ModernMediasfuGeneric from './ModernMediasfuGeneric';
import type { ModernMediasfuGenericOptions } from './ModernMediasfuGeneric';
import PreJoinPage from '../../components/miscComponents/PreJoinPage';
import type { PreJoinPageOptions } from '../../components/miscComponents/PreJoinPage';
import { hintMisspeltOptions } from '../../methods/utils/developerHints';
import { ModernAlertComponent } from '../display_components/ModernAlertComponent';
import { ModernLoadingModal } from '../display_components/ModernLoadingModal';
import { RoomFormPage } from './RoomForm';
import { RoomPanel } from './RoomPanel';
import { presetOf, startOptions, useMergedConfig, useServer } from './roomStart';
import type { RoomStartOptions } from './roomStart';

type Owned =
  | 'credentials' | 'config' | 'returnUI' | 'renderUIExternally' | 'noUIPreJoinOptions' | 'autoProceedPreJoin' | 'onPreJoinError'
  | 'onRoomEnded' | 'PrejoinPage' | 'imgSrc';

/** `MediasfuRoom` also takes every other option of `ModernMediasfuGeneric`, such as `uiOverrides`. */
export type MediasfuRoomOptions = RoomStartOptions & Omit<ModernMediasfuGenericOptions, Owned>;

const START_NAMES = ['preset', 'room', 'name', 'server', 'credentials', 'newRoom', 'config', 'onError', 'onEnded'] as const;

/**
 * A complete room in one line.
 *
 * With `name`, the person goes straight in: into `room`, or into a new one. Without `name`, they see the Create / Join form.
 *
 * @example
 * ```tsx
 * import { MediasfuRoom } from 'mediasfu-reactnative';
 *
 * <MediasfuRoom preset="call" room="p12345678" name="ava" server="https://your-app.com/api/mediasfu" />
 * ```
 *
 * @example
 * ```tsx
 * <MediasfuRoom
 *   preset="meeting"
 *   name="ava"
 *   server="https://your-app.com/api/mediasfu"
 *   config={{
 *     logo: require('./logo.png'),
 *     colors: { accent: '#0f766e', background: '#06121a' },
 *     hide: ['record', 'polls'],
 *     start: { microphone: true },
 *   }}
 *   onEnded={() => navigation.navigate('ThankYou')}
 * />
 * ```
 */
export const MediasfuRoom: React.FC<MediasfuRoomOptions> = (props) => {
  const { preset, room, name, server, credentials, newRoom, config, onError, onEnded, ...rest } = props;
  const [problem, setProblem] = useState<PreJoinError | null>(null);
  const [ended, setEnded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const merged = useMergedConfig(preset, config);
  const functions = useServer(server, credentials);

  useEffect(() => {
    hintMisspeltOptions('MediasfuRoom', rest, START_NAMES);
  }, []);

  const again = useCallback(() => {
    setProblem(null);
    setEnded(false);
    setAttempt((count) => count + 1);
  }, []);

  // Our page already says what is happening before the room, and why it did not work: no loading box or message over it.
  // A lost connection after the call still gets its message: there our page only says that the person is out.
  const beforeRoom = useRef(false);
  const saysWhy = useRef(false);
  const uiOverrides = useMemo(
    () => ({
      loadingModal: {
        render: (modal: React.ComponentProps<typeof ModernLoadingModal>) => (beforeRoom.current ? null : <ModernLoadingModal {...modal} />),
      },
      alert: {
        render: (alert: React.ComponentProps<typeof ModernAlertComponent>) => (saysWhy.current ? null : <ModernAlertComponent {...alert} />),
      },
      ...rest.uiOverrides,
    }) as ModernMediasfuGenericOptions['uiOverrides'],
    [rest.uiOverrides],
  );

  // The room keeps this page mounted by its identity, so it reads what changes from here.
  const now = useRef({ props, merged, problem, ended, attempt, again, setProblem });
  now.current = { props, merged, problem, ended, attempt, again, setProblem };

  // Our page goes away when the room opens. Which start that was tells the next page that the person comes back from it:
  // that page appears before `ended` is set, and must not start a room or join by itself.
  const roomOf = useRef(-1);

  const FirstPage = useMemo(() => {
    const Page: React.FC<PreJoinPageOptions> = (page) => {
      const state = now.current;
      const { props: given } = state;
      const [cameFrom] = useState(() => roomOf.current);
      // The room says it, too: it takes `autoProceedPreJoin` back once somebody was in it.
      const cameBack = cameFrom === state.attempt || page.autoProceedPreJoin === false;
      useEffect(() => {
        const mine = now.current.attempt;
        return () => { roomOf.current = mine; };
      }, []);
      const isOut = state.ended || (cameBack && !state.problem);
      const speaks = Boolean(given.name) || state.ended;
      beforeRoom.current = speaks;
      saysWhy.current = Boolean(given.name) && !isOut;
      useEffect(() => {
        beforeRoom.current = speaks;
        return () => { beforeRoom.current = false; saysWhy.current = false; };
      }, [speaks]);
      const report = (error: PreJoinError) => {
        given.onError?.(error);
        if (given.name) state.setProblem(error);
      };
      if (isOut) {
        return <RoomPanel config={state.merged} title="You left the room" button={given.name && !given.room ? 'Start a new room' : 'Join again'} onPress={state.again} />;
      }
      if (!given.name) {
        return (
          <RoomFormPage
            {...page}
            onPreJoinError={report}
            returnUI
            autoProceedPreJoin={false}
            prefill={{ meetingID: given.room, eventType: given.preset ? presetOf(given.preset).eventType : undefined, ...given.newRoom }}
          />
        );
      }
      if (state.problem) {
        return (
          <RoomPanel
            config={state.merged}
            problem
            title={state.problem.action === 'create' ? 'The room did not start' : 'You could not join the room'}
            text={state.problem.message.replace(/^Unable to (?:create|join) room[.,]\s*/i, '')}
            button="Try again"
            onPress={state.again}
          />
        );
      }
      return (
        <>
          <RoomPanel config={state.merged} busy title={given.room ? 'Joining the room' : 'Starting the room'} />
          <PreJoinPage {...page} onPreJoinError={report} returnUI={false} autoProceedPreJoin noUIPreJoinOptions={startOptions(given)} />
        </>
      );
    };
    return Page;
  }, []);

  return (
    <ModernMediasfuGeneric
      // Joining again starts from a clean room: nothing of the last call is left in it.
      key={attempt}
      {...rest}
      {...functions}
      uiOverrides={uiOverrides}
      credentials={credentials}
      config={merged}
      autoProceedPreJoin
      leaveOnUnmount
      PrejoinPage={FirstPage as unknown as ModernMediasfuGenericOptions['PrejoinPage']}
      onPreJoinError={(error) => {
        onError?.(error);
        setProblem(error);
      }}
      onRoomEnded={() => {
        setEnded(true);
        onEnded?.();
      }}
    />
  );
};

export default MediasfuRoom;
