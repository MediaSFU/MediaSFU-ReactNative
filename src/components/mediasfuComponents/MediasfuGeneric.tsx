import { translatedVoiceOf, getRoomReadiness, hintOnce, reportPreJoinError, type OnPreJoinErrorType } from 'mediasfu-shared';
import React, { useEffect, useState, useRef } from 'react';
import { BackHandler, Text, View, Pressable, Platform, Dimensions, StatusBar, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { applyRoomColors, paint, releaseRoomColors } from '../../components_modern/core/roomColors';
import { RoomLookContext } from '../../components_modern/core/roomLook';
import { getModernColors } from '../../components_modern/core/modernTheme';
import { KeyboardSpace, RoomFrame } from '../../components_modern/core/RoomFrame';
import { finishCustomScreenCapture } from '../../consumers/screenCapture';
import { closeRoomConnections } from '../../methods/utils/closeRoomConnections';
import { confirmExit } from '../../methods/exitMethods/confirmExit';
import { checkRoomConfig, withoutHidden } from '../../components_modern/mediasfu_components/roomConfig';
import type { RoomConfig } from '../../components_modern/mediasfu_components/roomConfig';
import { getStatusBarHeight } from 'react-native-status-bar-height';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import { request, PERMISSIONS, RESULTS } from 'react-native-permissions';


// initial values
import { initialValuesState } from '../../methods/utils/initialValuesState';

// import components for display (samples)

import MainAspectComponent from '../../components/displayComponents/MainAspectComponent';
import LoadingModal from '../../components/displayComponents/LoadingModal';
import ControlButtonsComponent from '../../components/displayComponents/ControlButtonsComponent';
import ControlButtonsAltComponent from '../../components/displayComponents/ControlButtonsAltComponent';
import ControlButtonsComponentTouch from '../../components/displayComponents/ControlButtonsComponentTouch';
import OthergridComponent from '../../components/displayComponents/OtherGridComponent';
import MainScreenComponent from '../../components/displayComponents/MainScreenComponent';
import MainGridComponent from '../../components/displayComponents/MainGridComponent';
import SubAspectComponent from '../../components/displayComponents/SubAspectComponent';
import MainContainerComponent from '../../components/displayComponents/MainContainerComponent';
import AlertComponent from '../../components/displayComponents/AlertComponent';
import VideoCard from '../../components/displayComponents/VideoCard';
import AudioCard from '../../components/displayComponents/AudioCard';
import MiniCard from '../../components/displayComponents/MiniCard';
import MenuModal from '../../components/menuComponents/MenuModal';
import RecordingModal from '../../components/recordingComponents/RecordingModal';
import RequestsModal from '../../components/requestsComponents/RequestsModal';
import WaitingRoomModal from '../../components/waitingComponents/WaitingModal';
import MiniAudio from '../../components/displayComponents/MiniAudio';
import MiniAudioPlayer from '../../methods/utils/MiniAudioPlayer/MiniAudioPlayer';
import DisplaySettingsModal from '../../components/displaySettingsComponents/DisplaySettingsModal';
import EventSettingsModal from '../../components/eventSettingsComponents/EventSettingsModal';
import CoHostModal from '../../components/coHostComponents/CoHostModal';
import ParticipantsModal from '../../components/participantsComponents/ParticipantsModal';
import MessagesModal from '../../components/messageComponents/MessagesModal';
import PanelistsModal from '../../components/panelistsComponents/PanelistsModal';
import PermissionsModal from '../../components/permissionsComponents/PermissionsModal';
import MediaSettingsModal from '../../components/mediaSettingsComponents/MediaSettingsModal';
import ConfirmExitModal from '../../components/exitComponents/ConfirmExitModal';
import ConfirmHereModal from '../../components/miscComponents/ConfirmHereModal';
import ShareEventModal from '../../components/miscComponents/ShareEventModal';
import WelcomePage, {
  WelcomePageOptions,
} from '../../components/miscComponents/WelcomePage';

import PollModal from '../../components/pollsComponents/PollModal';
import BackgroundModal from '../../components/backgroundComponents/BackgroundModal';
import TranslationSettingsModal from '../../components/translationComponents/TranslationSettingsModal';
import BreakoutRoomsModal from '../../components/breakoutComponents/BreakoutRoomsModal';
import ConfigureWhiteboardModal from '../../components/whiteboardComponents/ConfigureWhiteboardModal';
import Whiteboard from '../../components/whiteboardComponents/Whiteboard';
import Screenboard from '../../components/screenboardComponents/Screenboard';
import ScreenboardModal from '../../components/screenboardComponents/ScreenboardModal';

// Override helpers for UI customization
import { withOverride, withFunctionOverride } from '../mediasfuComponents/overrideHelpers';

// pagination and display of media (samples)
import Pagination from '../../components/displayComponents/Pagination';
import FlexibleGrid from '../../components/displayComponents/FlexibleGrid';
import FlexibleVideo from '../../components/displayComponents/FlexibleVideo';
import AudioGrid from '../../components/displayComponents/AudioGrid';
import MeetingProgressTimer from '../../components/displayComponents/MeetingProgressTimer';
import { ParticipantsCounterBadge } from '../../components_modern/display_components/ParticipantsCounterBadge';
import { createModernReactNativeOverrides } from '../../components_modern/modernOverrides';
import { LiveSubtitleProvider } from '../../contexts/LiveSubtitleContext';

// import methods for control (samples)
import { launchMenuModal } from '../../methods/menuMethods/launchMenuModal';
import { launchRecording } from '../../methods/recordingMethods/launchRecording';
import { startRecording } from '../../methods/recordingMethods/startRecording';
import { confirmRecording } from '../../methods/recordingMethods/confirmRecording';
import { launchWaiting } from '../../methods/waitingMethods/launchWaiting';
import { launchCoHost } from '../../methods/coHostMethods/launchCoHost';
import { launchMediaSettings } from '../../methods/mediaSettingsMethods/launchMediaSettings';
import { launchDisplaySettings } from '../../methods/displaySettingsMethods/launchDisplaySettings';
import { launchSettings } from '../../methods/settingsMethods/launchSettings';
import { launchRequests } from '../../methods/requestsMethods/launchRequests';
import { launchParticipants } from '../../methods/participantsMethods/launchParticipants';
import { launchMessages } from '../../methods/messageMethods/launchMessages';
import { launchPanelists } from '../../methods/panelistsMethods/launchPanelists';
import { launchPermissions } from '../../methods/permissionsMethods/launchPermissions';
import { launchConfirmExit } from '../../methods/exitMethods/launchConfirmExit';

import { launchPoll } from '../../methods/pollsMethods/launchPoll';
import { launchBackground } from '../../methods/backgroundMethods/launchBackground';
import { launchBreakoutRooms } from '../../methods/breakoutRoomsMethods/launchBreakoutRooms';
import { launchConfigureWhiteboard } from '../../methods/whiteboardMethods/launchConfigureWhiteboard';

// Import the platform-specific WebRTC module (options are for ios, android, web)
import {
  mediaDevices,
  registerGlobals,
  MediaStream as NativeMediaStream,
  MediaStreamTrack,
} from '../../methods/utils/webrtc/webrtc';

// mediasfu functions -- examples
import { connectSocket, connectLocalSocket } from '../../sockets/SocketManager';
import { joinRoomClient } from '../../ProducerClient/producerClientEmits/joinRoomClient';
import { joinLocalRoom } from '../../producers/producerEmits/joinLocalRoom';
import { updateRoomParametersClient } from '../../ProducerClient/producerClientEmits/updateRoomParametersClient';
import { createDeviceClient } from '../../ProducerClient/producerClientEmits/createDeviceClient';

import { switchVideoAlt } from '../../methods/streamMethods/switchVideoAlt';
import { clickVideo } from '../../methods/streamMethods/clickVideo';
import { clickAudio } from '../../methods/streamMethods/clickAudio';
import { clickScreenShare } from '../../methods/streamMethods/clickScreenShare';
import { streamSuccessVideo } from '../../consumers/streamSuccessVideo';
import { streamSuccessAudio } from '../../consumers/streamSuccessAudio';
import { streamSuccessScreen } from '../../consumers/streamSuccessScreen';
import { streamSuccessAudioSwitch } from '../../consumers/streamSuccessAudioSwitch';
import { checkPermission } from '../../consumers/checkPermission';

// mediasfu functions
import { updateMiniCardsGrid } from '../../consumers/updateMiniCardsGrid';
import { mixStreams } from '../../consumers/mixStreams';
import { dispStreams } from '../../consumers/dispStreams';
import { stopShareScreen } from '../../consumers/stopShareScreen';
import { checkScreenShare } from '../../consumers/checkScreenShare';
import { startShareScreen } from '../../consumers/startShareScreen';
import { ScreenAudioPromptHost } from '../../components/miscComponents/ScreenAudioPrompt';
import NativeScreenCaptureHost from '../../components/miscComponents/NativeScreenCaptureHost';
import type { ScreenAudioMode } from '../../consumers/screenAudio';
import { requestScreenShare } from '../../consumers/requestScreenShare';
import { reorderStreams } from '../../consumers/reorderStreams';
import { prepopulateUserMedia } from '../../consumers/prepopulateUserMedia';
import { getVideos } from '../../consumers/getVideos';
import { rePort } from '../../consumers/rePort';
import { trigger } from '../../consumers/trigger';
import { consumerResume } from '../../consumers/consumerResume';
import { connectSendTransportAudio } from '../../consumers/connectSendTransportAudio';
import { connectSendTransportVideo } from '../../consumers/connectSendTransportVideo';
import { connectSendTransportScreen } from '../../consumers/connectSendTransportScreen';
import { processConsumerTransports } from '../../consumers/processConsumerTransports';
import { resumePauseStreams } from '../../consumers/resumePauseStreams';
import { readjust } from '../../consumers/readjust';
import { checkGrid } from '../../consumers/checkGrid';
import { getEstimate } from '../../consumers/getEstimate';
import { calculateRowsAndColumns } from '../../consumers/calculateRowsAndColumns';
import { addVideosGrid } from '../../consumers/addVideosGrid';
import { onScreenChanges } from '../../consumers/onScreenChanges';
import { sleep } from '../../methods/utils/sleep';
import { changeVids } from '../../consumers/changeVids';
import { compareActiveNames } from '../../consumers/compareActiveNames';
import { compareScreenStates } from '../../consumers/compareScreenStates';
import { createSendTransport } from '../../consumers/createSendTransport';
import { resumeSendTransportAudio } from '../../consumers/resumeSendTransportAudio';
import { receiveAllPipedTransports } from '../../consumers/receiveAllPipedTransports';
import { disconnectSendTransportVideo } from '../../consumers/disconnectSendTransportVideo';
import { disconnectSendTransportAudio } from '../../consumers/disconnectSendTransportAudio';
import { disconnectSendTransportScreen } from '../../consumers/disconnectSendTransportScreen';
import { connectSendTransport } from '../../consumers/connectSendTransport';
import { getPipedProducersAlt } from '../../consumers/getPipedProducersAlt';
import { signalNewConsumerTransport } from '../../consumers/signalNewConsumerTransport';
import { connectRecvTransport } from '../../consumers/connectRecvTransport';
import { reUpdateInter } from '../../consumers/reUpdateInter';
import { updateParticipantAudioDecibels } from '../../consumers/updateParticipantAudioDecibels';
import { closeAndResize } from '../../consumers/closeAndResize';
import { autoAdjust } from '../../consumers/autoAdjust';
import { switchUserVideoAlt } from '../../consumers/switchUserVideoAlt';
import { switchUserVideo } from '../../consumers/switchUserVideo';
import { switchUserAudio } from '../../consumers/switchUserAudio';
import { receiveRoomMessages } from '../../consumers/receiveRoomMessages';
import { formatNumber } from '../../methods/utils/formatNumber';
import { connectIps } from '../../consumers/connectIps';
import { connectLocalIps } from '../../consumers/connectLocalIps';

import { pollUpdated } from '../../methods/pollsMethods/pollUpdated';
import { handleCreatePoll } from '../../methods/pollsMethods/handleCreatePoll';
import { handleEndPoll } from '../../methods/pollsMethods/handleEndPoll';
import { handleVotePoll } from '../../methods/pollsMethods/handleVotePoll';

import { breakoutRoomUpdated } from '../../methods/breakoutRoomsMethods/breakoutRoomUpdated';

import { startMeetingProgressTimer } from '../../methods/utils/meetingTimer/startMeetingProgressTimer';
import { updateRecording } from '../../methods/recordingMethods/updateRecording';
import { stopRecording } from '../../methods/recordingMethods/stopRecording';

import { userWaiting } from '../../producers/socketReceiveMethods/userWaiting';
import { personJoined } from '../../producers/socketReceiveMethods/personJoined';
import { allWaitingRoomMembers } from '../../producers/socketReceiveMethods/allWaitingRoomMembers';
import { roomRecordParams } from '../../producers/socketReceiveMethods/roomRecordParams';
import { banParticipant } from '../../producers/socketReceiveMethods/banParticipant';
import { updatedCoHost } from '../../producers/socketReceiveMethods/updatedCoHost';
import { participantRequested } from '../../producers/socketReceiveMethods/participantRequested';
import { screenProducerId } from '../../producers/socketReceiveMethods/screenProducerId';
import { updateMediaSettings } from '../../producers/socketReceiveMethods/updateMediaSettings';
import { producerMediaPaused } from '../../producers/socketReceiveMethods/producerMediaPaused';
import { producerMediaResumed } from '../../producers/socketReceiveMethods/producerMediaResumed';
import { producerMediaClosed } from '../../producers/socketReceiveMethods/producerMediaClosed';
import { controlMediaHost } from '../../producers/socketReceiveMethods/controlMediaHost';
import { meetingEnded } from '../../producers/socketReceiveMethods/meetingEnded';
import { disconnectUserSelf } from '../../producers/socketReceiveMethods/disconnectUserSelf';
import { receiveMessage } from '../../producers/socketReceiveMethods/receiveMessage';
import { meetingTimeRemaining } from '../../producers/socketReceiveMethods/meetingTimeRemaining';
import { meetingStillThere } from '../../producers/socketReceiveMethods/meetingStillThere';
import { startRecords } from '../../producers/socketReceiveMethods/startRecords';
import { reInitiateRecording } from '../../producers/socketReceiveMethods/reInitiateRecording';
import { getDomains } from '../../producers/socketReceiveMethods/getDomains';
import { updateConsumingDomains } from '../../producers/socketReceiveMethods/updateConsumingDomains';
import { recordingNotice } from '../../producers/socketReceiveMethods/recordingNotice';
import { timeLeftRecording } from '../../producers/socketReceiveMethods/timeLeftRecording';
import { stoppedRecording } from '../../producers/socketReceiveMethods/stoppedRecording';
import { hostRequestResponse } from '../../producers/socketReceiveMethods/hostRequestResponse';
import { allMembers } from '../../producers/socketReceiveMethods/allMembers';
import { allMembersRest } from '../../producers/socketReceiveMethods/allMembersRest';
import { disconnect } from '../../producers/socketReceiveMethods/disconnect';
import { sessionReplaced } from '../../producers/socketReceiveMethods/sessionReplaced';
import type { SessionReplacedData } from 'mediasfu-shared';
import { checkLimitsAndMakeRequest as rejoinWithCredentials } from '../../methods/utils/checkLimitsAndMakeRequest';
import {
  panelistsUpdated,
  panelistFocusChanged,
  addedAsPanelist,
  removedFromPanelists,
  controlMedia as controlPanelistMedia,
} from '../../producers/socketReceiveMethods/panelistReceiveMethods';
import {
  permissionUpdated,
  permissionConfigUpdated,
} from '../../producers/socketReceiveMethods/permissionReceiveMethods';

import { captureCanvasStream } from '../../methods/whiteboardMethods/captureCanvasStream';
import { resumePauseAudioStreams } from '../../consumers/resumePauseAudioStreams';
import { processConsumerTransportsAudio } from '../../consumers/processConsumerTransportsAudio';
import {
  pauseOriginalProducer,
  resumeOriginalProducer,
  stopConsumingTranslation,
} from '../../consumers/translationConsumerSwitch';
import {
  translationChannelsAvailable,
  translationConfigUpdated,
  translationError,
  translationLanguageSet,
  translationMemberState,
  translationProducerClosed,
  translationProducerReady,
  translationRoomConfig,
  translationSpeakerOutputChanged,
  translationSubscribed,
  translationTranscript,
  translationUnsubscribed,
  TranslationMemberStateData,
  TranslationProducerMap,
  TranslationRoomConfig,
  TranslationTranscriptData,
} from '../../producers/socketReceiveMethods/translationReceiveMethods';
import {
  pruneExpiredSubtitles,
  type LiveSubtitle,
  updateLiveSubtitlesFromTranscript,
} from 'mediasfu-shared';

import { Socket } from 'socket.io-client';
import {
  AParamsType,
  AudioDecibels,
  BreakoutParticipant,
  CoHostResponsibility,
  ComponentSizes,
  GridSizes,
  HParamsType,
  MeetingRoomParams,
  Message,
  Participant,
  Poll,
  ResponseJoinRoom,
  ResponseJoinLocalRoom,
  ScreenParamsType,
  ScreenState,
  Stream,
  UserRecordingParams,
  VParamsType,
  VidCons,
  WaitingRoomParticipant,
  WhiteboardUser,
  Request,
  Transport as TransportType,
  RecordParams,
  EventType,
  ConsumeSocket,
  AllMembersData,
  AllMembersRestData,
  AllWaitingRoomMembersData,
  UpdatedCoHostData,
  Settings,
  UpdateConsumingDomainsData,
  HostRequestResponseData,
  PollUpdatedData,
  BreakoutRoomUpdatedData,
  ButtonTouch,
  CustomButton,
  SeedData,
  PreJoinPageOptions,
  Shape,
  SelfieSegmentation,
  MediaStream as MediaStreamType,
  CreateMediaSFURoomOptions,
  JoinMediaSFURoomOptions,
  JoinRoomOnMediaSFUType,
  CreateRoomOnMediaSFUType,
  CustomVideoCardType,
  CustomAudioCardType,
  CustomMiniCardType,
} from '../../@types/types';
import {
  Device,
  Producer,
  ProducerOptions,
  RtpCapabilities,
  Transport,
} from 'mediasoup-client/lib/types';
import { createResponseJoinRoom } from '../../methods/utils/createResponseJoinRoom';

type NativeSidebarContent =
  | 'none'
  | 'menu'
  | 'participants'
  | 'messages'
  | 'requests'
  | 'waiting'
  | 'coHost'
  | 'mediaSettings'
  | 'displaySettings'
  | 'eventSettings'
  | 'recording'
  | 'polls'
  | 'breakout'
  | 'shareEvent'
  | 'background'
  | 'translation'
  | 'panelists'
  | 'permissions'
  | 'configureWhiteboard'
  | 'screenboard';

export type MediasfuGenericOptions = {
  /** Logo, colors, hidden buttons, theme, and what is on at the start: `{ hide: ['record'], colors: { accent: '#0f766e' } }`. */
  config?: RoomConfig;
  /**
   * The first page. Pass `PreJoinPage` for the Create / Join form. The default, `WelcomePage`, asks for the token of an
   * existing room and reads neither your key nor your own create and join functions. `ModernMediasfuGeneric` has the form.
   */
  PrejoinPage?: (
    options: PreJoinPageOptions | WelcomePageOptions
  ) => React.ReactNode;
  /** Address of your own MediaSFU Open server. Leave it out for MediaSFU Cloud. */
  localLink?: string;
  /**
   * Matters only with `localLink`: also connect the room to MediaSFU Cloud, with the credentials your server holds. Default true.
   */
  connectMediaSFU?: boolean;
  /**
   * Your MediaSFU API user name and 64-character key, for your own device only: they can be read out of an app.
   * In an app for other people, leave this out and pass `createMediaSFURoom` and `joinMediaSFURoom`.
   */
  credentials?: { apiUserName: string; apiKey: string };
  /**
   * Show the room without connecting to anything: for design work, tests and demos. Use it with `useSeed` and `seedData`.
   */
  useLocalUIMode?: boolean;
  /** People, messages, polls and so on to show with `useSeed`. */
  seedData?: SeedData;
  /** Fill the room with `seedData`. Default false. */
  useSeed?: boolean;
  /** Address of your logo, shown on the first page. Default: the MediaSFU logo. */
  imgSrc?: string;
  /** The room state you keep for your own screens. With `useMediasfuHeadless()`, pass `room.sourceParameters`. */
  sourceParameters?: { [key: string]: any };
  /** Receives the newest room state, methods included, after every change. */
  updateSourceParameters?: (data: { [key: string]: any }) => void;
  /**
   * Called whenever the media graph changes — new/lost streams, a local
   * track toggling, screen share starting, consumers changing. Reasons are
   * coalesced into one microtask-deferred call per tick.
   *
   * The reliable way for a returnUI={false} surface to re-read media
   * without polling.
   */
  onMediaChanged?: (info: { reasons: string[]; parameters: any }) => void;
  /**
   * `false` runs the room without any screen of ours, for your own screens. It then needs `noUIPreJoinOptions` and a
   * `PrejoinPage` that reads them (`PreJoinPage`, or use `ModernMediasfuGeneric`). Default true.
   */
  returnUI?: boolean;
  /**
   * Keep the standard native UI routing active while an engine-owned renderer
   * is mounted through ModernMediasfuGenericHead.
   */
  renderUIExternally?: boolean;
  /** Disable camera simulcast even in larger rooms. */
  simulcastOff?: boolean;
  /** Capacity hint for servers that omit capacity in their join response. */
  roomCapacity?: number;
  /**
   * Which room to create or join without the form:
   * `{ action: "create", userName, duration, capacity, eventType }` or `{ action: "join", meetingID, userName }`.
   * `userName` is 2 to 10 letters or digits. With `returnUI` on, also set `autoProceedPreJoin`.
   */
  noUIPreJoinOptions?: CreateMediaSFURoomOptions | JoinMediaSFURoomOptions;
  /** Start with `noUIPreJoinOptions` at once and show our room afterwards: no form, but our screens. */
  autoProceedPreJoin?: boolean;
  /** Your own join function. It receives `{ payload }`, asks your server, and returns `{ success, data }`. */
  joinMediaSFURoom?: JoinRoomOnMediaSFUType;
  /**
   * Your own create function. It receives `{ payload }`, asks your server, and returns `{ success, data }`.
   * See https://mediasfu.com/docs/usage/secure-backend-proxy/
   */
  createMediaSFURoom?: CreateRoomOnMediaSFUType;
  /**
   * Called when a room could not be created or joined. Needed most with `returnUI={false}`, where no form shows the
   * reason. Without it, the reason goes to the console.
   */
  onPreJoinError?: OnPreJoinErrorType;
  /** Called once when this person is out of the room: they left, were removed, or the room ended. */
  onRoomEnded?: () => void;
  /**
   * Leaves the room when your app takes this component off the screen: the microphone, the camera and the connection stop.
   * `onRoomEnded` stays silent then, because your app did it. `MediasfuRoom` does this by itself. Default false: the call
   * goes on.
   */
  leaveOnUnmount?: boolean;

  // Custom component options
  /** Draws each person who has video, in place of our card. */
  customVideoCard?: CustomVideoCardType;
  /** Draws each person who has no video, in place of our card. */
  customAudioCard?: CustomAudioCardType;
  /** Draws the small card of a person, in place of ours. */
  customMiniCard?: CustomMiniCardType;
  /**
   * Your own room screen, shown once the room is joined. It receives `{ parameters }`: the room state and its methods.
   */
  customComponent?: React.FC<{ parameters: any }>;
  /** Styles for the outermost view of the room. */
  containerStyle?: object; // React Native ViewStyle
  /** Explicit embedded boundary. Otherwise the root is measured with onLayout. */
  containerDimensions?: { width: number; height: number };
  useModernUI?: boolean;
  /**
   * Replace single parts and keep the rest: `{ menuModal: { component: MyMenu } }`. Keep the object the same between renders.
   */
  uiOverrides?: import('../../@types/types').MediasfuUICustomOverrides;
};

/**
 * MediasfuGeneric component provides a flexible foundation for building real-time media collaboration experiences.
 * It supports audio/video conferencing, screen sharing, chat, polls, breakout rooms, and recording capabilities
 * with full WebRTC/Mediasoup integration.
 *
 * ### Key Features
 * - **Real-time Media**: Audio, video, and screen sharing with adaptive quality
 * - **Interactive Tools**: Chat, polls, breakout rooms, whiteboard
 * - **Recording**: Cloud recording with custom layouts and orientations
 * - **Flexible UI**: Complete UI override system for custom branding
 * - **Custom Cards**: Replace default video/audio card components
 * - **Seed Data**: Pre-populate state for testing or demos
 * - **Local Mode**: Run against local MediaSFU Community Edition server
 * - **MediaSFU Cloud**: Seamless integration with hosted MediaSFU service
 *
 * ### Connection Modes
 * 1. **MediaSFU Cloud** (default): `connectMediaSFU: true` with credentials
 * 2. **Community Edition**: `localLink` pointing to self-hosted server
 * 3. **Local UI Mode**: `useLocalUIMode: true` for offline testing
 *
 * ### Customization Options
 * - `customVideoCard`: Custom render function for video participants
 * - `customAudioCard`: Custom render function for audio-only participants
 * - `customMiniCard`: Custom render function for minimized cards
 * - `uiOverrides`: Replace entire UI components (modals, grids, controls)
 * - `PrejoinPage`: Custom prejoin/welcome screen
 *
 * @component
 * @param {MediasfuGenericOptions} props - Component properties
 * @returns {React.FC<MediasfuGenericOptions>} MediaSFU Generic component
 *
 * @example
 * ```tsx
 * // Basic MediaSFU Cloud connection
 * import { MediasfuGeneric } from 'mediasfu-reactnative';
 *
 * function App() {
 *   return (
 *     <MediasfuGeneric
 *       credentials={{
 *         apiUserName: 'your-api-username',
 *         apiKey: 'your-api-key'
 *       }}
 *     />
 *   );
 * }
 * ```
 *
 * @example
 * ```tsx
 * // Community Edition with custom video cards
 * import { MediasfuGeneric } from 'mediasfu-reactnative';
 * import { CustomVideoCard } from './CustomVideoCard';
 *
 * function App() {
 *   return (
 *     <MediasfuGeneric
 *       localLink="http://localhost:3000"
 *       connectMediaSFU={false}
 *       customVideoCard={(props) => (
 *         <CustomVideoCard {...props} borderColor="#00ff00" />
 *       )}
 *     />
 *   );
 * }
 * ```
 *
 * @example
 * ```tsx
 * // Testing with seed data and UI overrides
 * import { MediasfuGeneric } from 'mediasfu-reactnative';
 * import { CustomMainGrid } from './CustomMainGrid';
 *
 * function App() {
 *   const seedData = {
 *     member: 'John Doe',
 *     host: 'Jane Smith',
 *     eventType: 'conference',
 *     participants: [
 *       { name: 'Jane Smith', audioID: 'audio1', videoID: 'video1' },
 *       { name: 'John Doe', audioID: 'audio2', videoID: '' }
 *     ]
 *   };
 *
 *   return (
 *     <MediasfuGeneric
 *       useSeed
 *       seedData={seedData}
 *       useLocalUIMode
 *       uiOverrides={{
 *         mainGrid: CustomMainGrid
 *       }}
 *       containerStyle={{ backgroundColor: '#1a1a1a' }}
 *     />
 *   );
 * }
 * ```
 */
const MediasfuGeneric: React.FC<MediasfuGenericOptions> = ({
  config,
  PrejoinPage = WelcomePage,
  localLink = '',
  connectMediaSFU = true,
  credentials = { apiUserName: '', apiKey: '' },
  useLocalUIMode = false,
  seedData = {},
  useSeed = false,
  imgSrc = typeof config?.logo === 'string' ? config.logo : 'https://mediasfu.com/images/logo192.png',
  sourceParameters,
  updateSourceParameters,
  onMediaChanged,
  returnUI = true,
  renderUIExternally = false,
  simulcastOff = false,
  roomCapacity,
  noUIPreJoinOptions,

  autoProceedPreJoin,
  joinMediaSFURoom,
  createMediaSFURoom,
  onPreJoinError,
  onRoomEnded,
  leaveOnUnmount = false,
  customVideoCard,
  customAudioCard,
  customMiniCard,
  customComponent,
  containerStyle,
  containerDimensions,
  useModernUI = true,
  uiOverrides: providedUIOverrides,
}) => {
  const [isDarkMode, setIsDarkMode] = useState<boolean>(config?.theme !== 'light');
  const hidden = config?.hide;
  const colorsOf = useRef({});
  const usesRoomColors = useRef(false);
  if (config?.colors || usesRoomColors.current) {
    // Before anything draws. A room without colors never touches the palette.
    usesRoomColors.current = Boolean(config?.colors);
    applyRoomColors(config?.colors, colorsOf.current);
  }
  useEffect(() => {
    if (usesRoomColors.current) applyRoomColors(config?.colors, colorsOf.current);
    return () => releaseRoomColors(colorsOf.current);
  }, []);
  useEffect(() => checkRoomConfig(config), [config]);
  // Only a room with `config` and our screens gets the new look; every other room stays as it is.
  const look = React.useMemo(
    () => (config && (returnUI || renderUIExternally) ? { isDarkMode, logo: config.logo } : null),
    [Boolean(config), returnUI, renderUIExternally, isDarkMode, config?.logo],
  );
  const updateIsDarkMode = (value: boolean) => setIsDarkMode(value);
  const themedSurfaceColor = React.useMemo(
    () => paint(isDarkMode ? 'rgba(15, 23, 42, 0.98)' : 'rgba(248, 250, 252, 0.98)'),
    [isDarkMode, config?.colors?.accent, config?.colors?.background],
  );
  const themedMenuColor = React.useMemo(
    () => paint(isDarkMode ? 'rgba(15, 23, 42, 0.98)' : 'rgba(248, 250, 252, 0.98)'),
    [isDarkMode, config?.colors?.accent, config?.colors?.background],
  );
  const themedPageColor = getModernColors(isDarkMode).roomBackground;
  const neutralControlIconColor = isDarkMode ? '#f8fafc' : '#0f172a';
  const [windowWidth, setWindowWidth] = useState<number>(
    containerDimensions?.width ?? Dimensions.get('window').width,
  );
  const [windowHeight, setWindowHeight] = useState<number>(
    containerDimensions?.height ?? Dimensions.get('window').height,
  );
  const uiOverrides = React.useMemo(
    () =>
      useModernUI
        ? createModernReactNativeOverrides(providedUIOverrides)
        : providedUIOverrides,
    [providedUIOverrides, useModernUI],
  );

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      if (!containerDimensions) {
        setWindowWidth(window.width);
        setWindowHeight(window.height);
      }
    });

    return () => {
      subscription?.remove?.();
    };
  }, [containerDimensions]);

  useEffect(() => {
    if (containerDimensions) {
      setWindowWidth(containerDimensions.width);
      setWindowHeight(containerDimensions.height);
    }
  }, [containerDimensions]);

  const handleContainerLayout = React.useCallback((event: any) => {
    if (containerDimensions) return;
    const width = Math.floor(event?.nativeEvent?.layout?.width ?? 0);
    const height = Math.floor(event?.nativeEvent?.layout?.height ?? 0);
    if (width > 0) setWindowWidth((current) => current === width ? current : width);
    if (height > 0) setWindowHeight((current) => current === height ? current : height);
  }, [containerDimensions]);

  const shouldAttachSidebar =
    (Platform.OS === 'web' && windowWidth >= 768) ||
    (Platform.OS !== 'web' && windowWidth >= 1200 && windowWidth > windowHeight);
  // Headless consumers own their surface; do not route into a hidden sidebar.
  const shouldUseSidebar = returnUI !== false || renderUIExternally;
  const sidebarPanelWidth = React.useMemo(
    () =>
      shouldAttachSidebar
        ? Math.min(Math.max(windowWidth * 0.2, 280), 420)
        : Math.max(Math.min(windowWidth - 24, 520), 280),
    [shouldAttachSidebar, windowWidth],
  );
  const showButtonLabels = React.useMemo(
    () => windowWidth >= 576,
    [windowWidth],
  );

  // Apply UI overrides using useMemo for performance
  const MainContainer = React.useMemo(
    () => withOverride(uiOverrides?.mainContainer, MainContainerComponent),
    [uiOverrides?.mainContainer],
  );
  const MainAspect = React.useMemo(
    () => withOverride(uiOverrides?.mainAspect, MainAspectComponent),
    [uiOverrides?.mainAspect],
  );
  const MainScreen = React.useMemo(
    () => withOverride(uiOverrides?.mainScreen, MainScreenComponent),
    [uiOverrides?.mainScreen],
  );
  const MainGrid = React.useMemo(
    () => withOverride(uiOverrides?.mainGrid, MainGridComponent),
    [uiOverrides?.mainGrid],
  );
  const SubAspect = React.useMemo(
    () => withOverride(uiOverrides?.subAspect, SubAspectComponent),
    [uiOverrides?.subAspect],
  );
  const OtherGrid = React.useMemo(
    () => withOverride(uiOverrides?.otherGrid, OthergridComponent),
    [uiOverrides?.otherGrid],
  );
  const FlexibleGridPrimary = React.useMemo(
    () => withOverride(uiOverrides?.flexibleGrid, FlexibleGrid),
    [uiOverrides?.flexibleGrid],
  );
  const FlexibleGridAlt = React.useMemo(
    () => withOverride(uiOverrides?.flexibleGridAlt, FlexibleGrid),
    [uiOverrides?.flexibleGridAlt],
  );
  const FlexibleVideoComponent = React.useMemo(
    () => withOverride(uiOverrides?.flexibleVideo, FlexibleVideo),
    [uiOverrides?.flexibleVideo],
  );
  const MeetingProgressTimerComponentBase = React.useMemo(
    () => withOverride(uiOverrides?.meetingProgressTimer, MeetingProgressTimer),
    [uiOverrides?.meetingProgressTimer],
  );
  const MeetingProgressTimerComponent = React.useMemo(() => {
    const TimerComponent = MeetingProgressTimerComponentBase as React.ComponentType<any>;
    return (props: any) => (
      <TimerComponent
        {...props}
        isDarkMode={isDarkMode}
        parameters={{ ...(props?.parameters || {}), isDarkModeValue: isDarkMode, updateIsDarkMode }}
      />
    );
  }, [MeetingProgressTimerComponentBase, isDarkMode]);
  const AudioGridComponent = React.useMemo(
    () => withOverride(uiOverrides?.audioGrid, AudioGrid),
    [uiOverrides?.audioGrid],
  );
  const PaginationComponent = React.useMemo(
    () => withOverride(uiOverrides?.pagination, Pagination),
    [uiOverrides?.pagination],
  );
  const ControlButtons = React.useMemo(
    () => withOverride(uiOverrides?.controlButtons, ControlButtonsComponent),
    [uiOverrides?.controlButtons],
  );
  const ControlButtonsAlt = React.useMemo(
    () => withOverride(uiOverrides?.controlButtonsAlt, ControlButtonsAltComponent),
    [uiOverrides?.controlButtonsAlt],
  );
  const ControlButtonsTouch = React.useMemo(
    () => withOverride(uiOverrides?.controlButtonsTouch, ControlButtonsComponentTouch),
    [uiOverrides?.controlButtonsTouch],
  );
  const LoadingModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.loadingModal, LoadingModal),
    [uiOverrides?.loadingModal],
  );
  const AlertComponentOverride = React.useMemo(
    () => withOverride(uiOverrides?.alert, AlertComponent),
    [uiOverrides?.alert],
  );
  const MenuModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.menuModal, MenuModal),
    [uiOverrides?.menuModal],
  );
  const RecordingModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.recordingModal, RecordingModal),
    [uiOverrides?.recordingModal],
  );
  const RequestsModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.requestsModal, RequestsModal),
    [uiOverrides?.requestsModal],
  );
  const WaitingRoomModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.waitingRoomModal, WaitingRoomModal),
    [uiOverrides?.waitingRoomModal],
  );
  const DisplaySettingsModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.displaySettingsModal, DisplaySettingsModal),
    [uiOverrides?.displaySettingsModal],
  );
  const EventSettingsModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.eventSettingsModal, EventSettingsModal),
    [uiOverrides?.eventSettingsModal],
  );
  const CoHostModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.coHostModal, CoHostModal),
    [uiOverrides?.coHostModal],
  );
  const ParticipantsModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.participantsModal, ParticipantsModal),
    [uiOverrides?.participantsModal],
  );
  const MessagesModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.messagesModal, MessagesModal),
    [uiOverrides?.messagesModal],
  );
  const PanelistsModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.panelistsModal, PanelistsModal),
    [uiOverrides?.panelistsModal],
  );
  const PermissionsModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.permissionsModal, PermissionsModal),
    [uiOverrides?.permissionsModal],
  );
  const MediaSettingsModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.mediaSettingsModal, MediaSettingsModal),
    [uiOverrides?.mediaSettingsModal],
  );
  const ConfirmExitModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.confirmExitModal, ConfirmExitModal),
    [uiOverrides?.confirmExitModal],
  );
  const ConfirmHereModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.confirmHereModal, ConfirmHereModal),
    [uiOverrides?.confirmHereModal],
  );
  const ShareEventModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.shareEventModal, ShareEventModal),
    [uiOverrides?.shareEventModal],
  );
  const PollModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.pollModal, PollModal),
    [uiOverrides?.pollModal],
  );
  const BackgroundModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.backgroundModal, BackgroundModal),
    [uiOverrides?.backgroundModal],
  );
  const TranslationSettingsModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.translationSettingsModal, TranslationSettingsModal),
    [uiOverrides?.translationSettingsModal],
  );
  const BreakoutRoomsModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.breakoutRoomsModal, BreakoutRoomsModal),
    [uiOverrides?.breakoutRoomsModal],
  );
  const ConfigureWhiteboardModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.configureWhiteboardModal, ConfigureWhiteboardModal),
    [uiOverrides?.configureWhiteboardModal],
  );
  const WhiteboardComponent = React.useMemo(
    () => withOverride(uiOverrides?.whiteboard, Whiteboard),
    [uiOverrides?.whiteboard],
  );
  const ScreenboardComponent = React.useMemo(
    () => withOverride(uiOverrides?.screenboard, Screenboard),
    [uiOverrides?.screenboard],
  );
  const ScreenboardModalComponent = React.useMemo(
    () => withOverride(uiOverrides?.screenboardModal, ScreenboardModal),
    [uiOverrides?.screenboardModal],
  );
  const VideoCardComponentOverride = React.useMemo(
    () => withOverride(uiOverrides?.videoCard, VideoCard),
    [uiOverrides?.videoCard],
  );
  const AudioCardComponentOverride = React.useMemo(
    () => withOverride(uiOverrides?.audioCard, AudioCard),
    [uiOverrides?.audioCard],
  );
  const MiniCardComponentOverride = React.useMemo(
    () => withOverride(uiOverrides?.miniCard, MiniCard),
    [uiOverrides?.miniCard],
  );

  // Function overrides
  const consumerResumeFn = React.useMemo(
    () => withFunctionOverride(uiOverrides?.consumerResume, consumerResume),
    [uiOverrides?.consumerResume],
  );
  const startShareScreenFn = React.useMemo(
    () => withFunctionOverride(uiOverrides?.startShareScreen, startShareScreen),
    [uiOverrides?.startShareScreen],
  );
  const addVideosGridFn = React.useMemo(
    () => withFunctionOverride(uiOverrides?.addVideosGrid, addVideosGrid),
    [uiOverrides?.addVideosGrid],
  );

  // Additional component overrides for MiniAudio and MiniAudioPlayer
  const MiniAudioComponentOverride = React.useMemo(
    () => withOverride(uiOverrides?.miniAudio, MiniAudio),
    [uiOverrides?.miniAudio],
  );
  const MiniAudioPlayerComponent = React.useMemo(
    () => withOverride(uiOverrides?.miniAudioPlayer, MiniAudioPlayer),
    [uiOverrides?.miniAudioPlayer],
  );

  const updateStatesToInitialValues = async () => {
    const initialValues = initialValuesState as { [key: string]: any };
    const updateFunctions = getAllParams() as unknown as {
      [key: string]: (value: any) => void;
    };

    for (const key in initialValues) {
      if (Object.prototype.hasOwnProperty.call(initialValues, key)) {
        const updateFunctionName = `update${
          key.charAt(0).toUpperCase() + key.slice(1)
        }`;
        const updateFunction = updateFunctions[updateFunctionName];

        if (typeof updateFunction === 'function') {
          try {
            updateFunction(initialValues[key]);
          } catch {
            // Do nothing
          }
        }
      }
    }
  };

  //logic to join room using socket
  async function joinRoom(data: {
    socket: Socket;
    roomName: string;
    islevel: string;
    member: string;
    sec: string;
    apiUserName: string;
  }): Promise<ResponseJoinRoom | null> {
    const { socket, roomName, islevel, member, sec, apiUserName } = data;
    try {
      // Emit the joinRoom event to the server using the provided socket
      const response = await joinRoomClient({
        socket,
        roomName,
        islevel,
        member,
        sec,
        apiUserName,
      });
      return response;
    } catch (error) {
      // Handle and log errors during the joinRoom process
      console.log('error', error);
      if (failJoin((error as { reason?: string } | undefined)?.reason || (error instanceof TypeError ? undefined : (error as Error | undefined)?.message))) return null;
      throw new Error(
        'Failed to join the room. Please check your connection and try again.',
      );

      // throw new Error('Failed to join the room. Please check your connection and try again.');
    }
  }

  registerGlobals(); // Register globals for WebRTC

  //validated is true if the user has entered the correct details and checked from the server
  const [validated, setValidated] = useState<boolean>(useLocalUIMode); // Validated state as boolean
  const wasInRoom = useRef(false);
  /** Set while the app has this component off the screen, with `leaveOnUnmount`. */
  const gone = useRef(false);
  const closeAll = useRef<() => void>(() => undefined);
  /** What arrives after the person has left, a connection or a camera, is closed at once. */
  const closeIfGone = () => {
    if (gone.current) closeAll.current();
  };
  const onRoomEndedRef = useRef(onRoomEnded);
  onRoomEndedRef.current = onRoomEnded;
  // Back from a room, nothing starts by itself: that would create another room, and bill it.
  // An app that only joins and doesn't listen for the end keeps coming back in, as before.
  const cameBack = useRef(false);
  if (validated) cameBack.current = false;
  else if (wasInRoom.current) cameBack.current = true;
  // After a failed join, too: trying again is for the person or the app to decide.
  const joinFailed = useRef(false);
  if (validated) joinFailed.current = false;
  const waits = joinFailed.current || (cameBack.current && (Boolean(onRoomEnded) || noUIPreJoinOptions?.action === 'create'));
  /** This person never was in the room: that is a failed join, not the end of a call. */
  const failJoin = (reason?: string) => {
    if (localLink || !onPreJoinError) return false;
    if (joinFailed.current) return true;
    const message = reason || 'Failed to join the room. Please check your connection and try again.';
    joinFailed.current = true;
    wasInRoom.current = false;
    socket.current?.off?.('disconnect');
    socket.current?.disconnect?.();
    roomName.current = ''; // the room's clock stops by this
    setValidated(false);
    updateIsLoadingModalVisible(false);
    reportPreJoinError({ action: 'join', message }, { returnUI, onPreJoinError });
    showAlert?.({ message, type: 'danger', duration: 3000 });
    return true;
  };
  useEffect(() => {
    if (validated) {
      wasInRoom.current = true;
    } else if (wasInRoom.current) {
      wasInRoom.current = false;
      onRoomEndedRef.current?.();
    }
  }, [validated]);
  useEffect(() => {
    // The default first page asks for a room's own details and reads none of these.
    if (
      PrejoinPage === WelcomePage && !validated &&
      (credentials?.apiKey || localLink || noUIPreJoinOptions || createMediaSFURoom || joinMediaSFURoom)
    ) {
      hintOnce(
        'first-page',
        'MediasfuGeneric opens WelcomePage, which asks for an existing room\'s token and ignores `credentials`, `localLink`, '
          + '`noUIPreJoinOptions` and your own create and join functions. For the Create / Join form, import PreJoinPage and '
          + 'pass PrejoinPage={PreJoinPage}, or use ModernMediasfuGeneric.',
      );
    }
  }, []);

  // UseRef hooks with type annotations
  const localUIMode = useRef<boolean>(useLocalUIMode); // Local UI mode (desktop or touch) as boolean
  const socket = useRef<Socket>({} as Socket); // Socket for the media server, type Socket or null
  const localSocket = useRef<Socket | null>(null); // Local socket for the media server, type Socket or null
  const roomData = useRef<ResponseJoinRoom | null>(null); // Room data, type ResponseJoinRoom or null
  const device = useRef<Device | null>(null); // Mediasoup Device, type Device or null

  // String references with useRef
  const apiUserName = useRef<string>(''); // API username, type string
  const apiToken = useRef<string>(''); // API token, type string
  const link = useRef<string>(''); // Link to the media server, type string

  //Room Details
  const roomName = useRef<string>(''); // Room name as string
  const member = useRef<string>(
    useSeed && seedData?.member ? seedData?.member : '',
  ); // Member name as string
  const adminPasscode = useRef<string>(''); // Admin passcode as string
  const islevel = useRef<string>(
    useSeed && seedData?.member
      ? seedData.member === seedData?.host
        ? '2'
        : '1'
      : '1',
  ); // Level of the user as string
  const coHost = useRef<string>(''); // Co-host as string
  const coHostResponsibility = useRef<CoHostResponsibility[]>([
    { name: 'participants', value: false, dedicated: false },
    { name: 'media', value: false, dedicated: false },
    { name: 'waiting', value: false, dedicated: false },
    { name: 'chat', value: false, dedicated: false },
  ]); // Array of co-host responsibilities
  const youAreCoHost = useRef<boolean>(
    coHost.current ? coHost.current === member.current : false,
  ); // True if the user is a co-host as boolean
  const youAreHost = useRef<boolean>(islevel ? islevel.current === '2' : false); // True if the user is a host as boolean
  const confirmedToRecord = useRef<boolean>(false); // True if the user has confirmed to record as boolean
  const meetingDisplayType = useRef<string>('media'); // Meeting display type as string
  const meetingVideoOptimized = useRef<boolean>(false); // True if the meeting video is optimized as boolean
  const eventType = useRef<EventType>(
    useSeed && seedData?.eventType ? seedData?.eventType : 'webinar',
  ); // Event type as string
  const participants = useRef<Participant[]>(
    useSeed && seedData?.participants ? seedData?.participants : [],
  ); // Array of participants
  const filteredParticipants = useRef<Participant[]>(participants.current); // Filtered participants as array of Participant
  const participantsCounter = useRef<number>(0); // Participants counter as number
  const participantsFilter = useRef<string>(''); // Participants filter as string
  // Media and Room Details
  const consume_sockets = useRef<ConsumeSocket[]>([]); // Array of consume sockets
  const rtpCapabilities = useRef<RtpCapabilities | null>(null); // RTP capabilities from MediaSoup, type RtpCapabilities or null
  const roomRecvIPs = useRef<string[]>([]); // Receiving IPs (domains) for the room consumer as strings
  const meetingRoomParams = useRef<MeetingRoomParams | null>(null); // Room parameters for the meeting/event room, type MeetingRoomParams or null
  const itemPageLimit = useRef<number>(4); // Number of items to show per page in the media display as number
  const audioOnlyRoom = useRef<boolean>(false); // True if the room is audio-only and does not support video as boolean
  const addForBasic = useRef<boolean>(false); // True if the room supports few producers as boolean
  const screenPageLimit = useRef<number>(4); // Number of people on the side-view of screen share as number
  const shareScreenStarted = useRef<boolean>(false); // True if screen share has started and started remotely as boolean
  const shared = useRef<boolean>(false); // True if screen share has started and started locally as boolean
  const targetOrientation = useRef<string>('landscape'); // Orientation of the media to be captured as string
  const targetResolution = useRef<string>('sd'); // Resolution of the media to be captured as string
  const targetResolutionHost = useRef<string>('sd'); // Resolution of the host media to be captured as string
  const vidCons = useRef<VidCons>({ width: 640, height: 360 }); // Constraints for video capture as array of VidConsType
  const frameRate = useRef<number>(10); // Frame rate for video capture as number
  const hParams = useRef<HParamsType>({} as HParamsType); // Host video encoding parameters, type HParamsType or null
  const vParams = useRef<VParamsType>({} as VParamsType); // Rest of members video encoding parameters, type VParamsType or null
  const screenParams = useRef<ScreenParamsType>({} as ScreenParamsType); // Screen share encoding parameters, type ScreenParamsType or null
  const aParams = useRef<AParamsType>({} as AParamsType); // Audio encoding parameters, type AParamsType or null

  //more room details
  // Room Details - Recording
  const recordingAudioPausesLimit = useRef<number>(0); // Number of pauses allowed for audio recording
  const recordingAudioPausesCount = useRef<number>(0); // Number of pauses for audio recording
  const recordingAudioSupport = useRef<boolean>(false); // True if the room supports audio recording
  const recordingAudioPeopleLimit = useRef<number>(0); // Number of people allowed for audio recording
  const recordingAudioParticipantsTimeLimit = useRef<number>(0); // Time limit for audio recording
  const recordingVideoPausesCount = useRef<number>(0); // Number of pauses for video recording
  const recordingVideoPausesLimit = useRef<number>(0); // Number of pauses allowed for video recording
  const recordingVideoSupport = useRef<boolean>(false); // True if the room supports video recording
  const recordingVideoPeopleLimit = useRef<number>(0); // Number of people allowed for video recording
  const recordingVideoParticipantsTimeLimit = useRef<number>(0); // Time limit for video recording
  const recordingAllParticipantsSupport = useRef<boolean>(false); // True if the room supports recording all participants
  const recordingVideoParticipantsSupport = useRef<boolean>(false); // True if the room supports recording video participants
  const recordingAllParticipantsFullRoomSupport = useRef<boolean>(false); // True if the room supports recording all participants in full room
  const recordingVideoParticipantsFullRoomSupport = useRef<boolean>(false); // True if the room supports recording video participants in full room
  const recordingPreferredOrientation = useRef<string>('landscape'); // Preferred orientation for recording
  const recordingSupportForOtherOrientation = useRef<boolean>(false); // True if the room supports recording for other orientations
  const recordingMultiFormatsSupport = useRef<boolean>(false); // True if the room supports recording multiple formats

  // User Recording Parameters
  const userRecordingParams = useRef<UserRecordingParams>({
    mainSpecs: {
      mediaOptions: 'video', // 'audio', 'video',
      audioOptions: 'all', // 'all', 'onScreen', 'host'
      videoOptions: 'all', // 'all', 'mainScreen'
      videoType: 'fullDisplay', // 'all', 'bestDisplay', 'fullDisplay'
      videoOptimized: false, // true, false
      recordingDisplayType: 'media', // 'media', 'video', 'all'
      addHLS: false, // true, false
    },
    dispSpecs: {
      nameTags: true, // true, false
      backgroundColor: '#000000', // '#000000', '#ffffff'
      nameTagsColor: '#ffffff', // '#000000', '#ffffff'
      orientationVideo: 'portrait', // 'landscape', 'portrait', 'all'
    },
  }); // User recording parameters with type UserRecordingParams

  // More Room Details - Recording
  const canRecord = useRef<boolean>(false); // True if the user can record
  const startReport = useRef<boolean>(false); // True if the user has started recording
  const endReport = useRef<boolean>(false); // True if the user has stopped recording
  const recordTimerInterval = useRef<NodeJS.Timeout | null>(null); // Interval for the recording timer
  const recordStartTime = useRef<number>(0); // Start time for the recording timer as timestamp or null
  const recordElapsedTime = useRef<number>(0); // Elapsed time for the recording timer
  const isTimerRunning = useRef<boolean>(false); // True if the recording timer is running
  const canPauseResume = useRef<boolean>(false); // True if the user can pause/resume recording
  const recordChangeSeconds = useRef<number>(15000); // Number of seconds to change the recording timer by
  const pauseLimit = useRef<number>(0); // Number of pauses allowed for recording
  const pauseRecordCount = useRef<number>(0); // Number of pauses for recording
  const canLaunchRecord = useRef<boolean>(true); // True if the user can launch recording
  const stopLaunchRecord = useRef<boolean>(false); // True if the user can stop recording

  //misc variables
  // State and references with type annotations
  const firstAll = useRef<boolean>(false); // True if it is the first time getting all parameters
  const updateMainWindow = useRef<boolean>(false); // Update main window
  const first_round = useRef<boolean>(false); // True if it is the first round of screen share
  const landScaped = useRef<boolean>(false); // True if the screen share is in landscape mode
  const lock_screen = useRef<boolean>(false); // True if the screen is locked in place for screen share
  const screenId = useRef<string>(''); // Screen share producer ID
  const allVideoStreams = useRef<(Participant | Stream)[]>([]); // Array of all video streams
  const newLimitedStreams = useRef<(Participant | Stream)[]>([]); // Array of new limited streams
  const newLimitedStreamsIDs = useRef<string[]>([]); // Array of new limited stream IDs
  const activeSounds = useRef<string[]>([]); // Array of active sounds
  const screenShareIDStream = useRef<string>(''); // Screen share stream ID
  const screenShareNameStream = useRef<string>(''); // Screen share stream name
  const adminIDStream = useRef<string>(''); // Admin stream ID
  const adminNameStream = useRef<string>(''); // Admin stream name
  const youYouStream = useRef<(Participant | Stream)[]>([]); // YouYou (own) stream
  const youYouStreamIDs = useRef<string[]>([]); // Array of YouYou (own) stream IDs
  const localStream = useRef<MediaStreamType | null>(null); // Local stream
  const recordStarted = useRef<boolean>(false); // True if recording has started
  const recordResumed = useRef<boolean>(false); // True if recording has resumed
  const recordPaused = useRef<boolean>(false); // True if recording has paused
  const recordStopped = useRef<boolean>(false); // True if recording has stopped
  const adminRestrictSetting = useRef<boolean>(false); // Admin's restrict setting
  const videoRequestState = useRef<string | null>(null); // Video request state as string or null
  const videoRequestTime = useRef<number>(0); // Video request time
  const videoAction = useRef<boolean>(false); // Video action as string
  const localStreamVideo = useRef<MediaStreamType | null>(null); // Local stream video
  const userDefaultVideoInputDevice = useRef<string>(''); // User's default video input device
  const currentFacingMode = useRef<string>('user'); // Current facing mode of the video input device
  const prevFacingMode = useRef<string>('user'); // Previous facing mode of the video input device
  const defVideoID = useRef<string>(''); // Default video ID
  const allowed = useRef<boolean>(false); // True if the user is allowed to turn on their camera
  const dispActiveNames = useRef<string[]>([]); // Display active names
  const p_dispActiveNames = useRef<string[]>([]); // Display active names (previous)
  const activeNames = useRef<string[]>([]); // Active names
  const prevActiveNames = useRef<string[]>([]); // Active names (previous)
  const p_activeNames = useRef<string[]>([]); // Active names (previous)
  const membersReceived = useRef<boolean>(false); // True if members have been received
  const deferScreenReceived = useRef<boolean>(false); // True if receiving the screen share has been deferred
  const hostFirstSwitch = useRef<boolean>(false); // True if the host has switched to the main screen
  const micAction = useRef<boolean>(false); // True if the user has requested to unmute
  const screenAction = useRef<boolean>(false); // True if the user has requested to share their screen
  const chatAction = useRef<boolean>(false); // True if the user has requested to chat
  const audioRequestState = useRef<string | null>(null); // Audio request state as string or null
  const screenRequestState = useRef<string | null>(null); // Screen request state as string or null
  const chatRequestState = useRef<string | null>(null); // Chat request state as string or null
  const audioRequestTime = useRef<number>(0); // Audio request time
  const screenRequestTime = useRef<number>(0); // Screen request time
  const chatRequestTime = useRef<number>(0); // Chat request time
  const updateRequestIntervalSeconds = useRef<number>(240); // Update request interval in seconds
  const oldSoundIds = useRef<string[]>([]); // Array of old sound IDs
  const hostLabel = useRef<string>('Host'); // Host label as string
  const mainScreenFilled = useRef<boolean>(false); // True if the main screen is filled
  const localStreamScreen = useRef<MediaStreamType | null>(null); // Local stream screen
  const [screenAlreadyOn, setScreenAlreadyOn] = useState<boolean>(false); // True if the screen is already on
  const [chatAlreadyOn, setChatAlreadyOn] = useState<boolean>(false); // True if the chat is already on
  const redirectURL = useRef<string>(''); // Redirect URL as string or null
  const oldAllStreams = useRef<(Participant | Stream)[]>([]); // Array of old all streams
  const adminVidID = useRef<string>(''); // Admin video ID as string or null
  const streamNames = useRef<Stream[]>([]); // Array of stream names
  const non_alVideoStreams = useRef<Participant[]>([]); // Array of non-al video streams
  const sortAudioLoudness = useRef<boolean>(false); // True if audio loudness is sorted
  const audioDecibels = useRef<AudioDecibels[]>([]); // Array of audio decibels
  const mixed_alVideoStreams = useRef<(Participant | Stream)[]>([]); // Array of mixed al video streams
  const non_alVideoStreams_muted = useRef<Participant[]>([]); // Array of non-al video streams muted
  const paginatedStreams = useRef<(Participant | Stream)[][]>([]); // Array of paginated streams
  const localStreamAudio = useRef<MediaStreamType | null>(null); // Local stream audio
  const defAudioID = useRef<string>(''); // Default audio ID as string or null
  const userDefaultAudioInputDevice = useRef<string>(''); // User's default audio input device
  const userDefaultAudioOutputDevice = useRef<string>(''); // User's default audio output device
  const prevAudioInputDevice = useRef<string>(''); // Previous audio input device
  const prevVideoInputDevice = useRef<string>(''); // Previous video input device
  const audioPaused = useRef<boolean>(false); // True if audio is paused
  const mainScreenPerson = useRef<string>(''); // Main screen person as string
  const adminOnMainScreen = useRef<boolean>(false); // True if the admin is on the main screen
  const screenStates = useRef<ScreenState[]>([
    {
      mainScreenPerson: '',
      mainScreenProducerId: '',
      mainScreenFilled: false,
      adminOnMainScreen: false,
    },
  ]); // Array of screen states

  const prevScreenStates = useRef<ScreenState[]>([
    {
      mainScreenPerson: '',
      mainScreenProducerId: '',
      mainScreenFilled: false,
      adminOnMainScreen: false,
    },
  ]); // Array of previous screen states

  const updateDateState = useRef<number | null>(null); // Date state for updating the screen states as number or null
  const lastUpdate = useRef<number | null>(null); // Last update time for updating the screen states as number or null
  const nForReadjustRecord = useRef<number>(0); // Number of times for readjusting the recording
  const fixedPageLimit = useRef<number>(4); // Fixed page limit for pagination
  const removeAltGrid = useRef<boolean>(false); // True if the alt grid should be removed
  const nForReadjust = useRef<number>(0); // Number of times for readjusting the recording
  const reorderInterval = useRef<number>(30000); // Reorder interval in milliseconds
  const fastReorderInterval = useRef<number>(10000); // Fast reorder interval in milliseconds
  const lastReorderTime = useRef<number>(0); // Last reorder time in milliseconds
  const audStreamNames = useRef<Stream[]>([]); // Array of audio stream names as strings
  const currentUserPage = useRef<number>(0); // Current user page

  const [mainHeightWidth, setMainHeightWidth] = useState<number>(
    eventType.current === 'webinar'
      ? 67
      : eventType.current === 'broadcast'
      ? 100
      : 0,
  ); // Main height and width as number

  const prevMainHeightWidth = useRef<number>(mainHeightWidth); // Previous main height and width
  const prevDoPaginate = useRef<boolean>(false); // Previous doPaginate as boolean
  const doPaginate = useRef<boolean>(false); // Do paginate as boolean
  const shareEnded = useRef<boolean>(false); // True if the share has ended
  const lStreams = useRef<(Participant | Stream)[]>([]); // Array of limited streams
  const chatRefStreams = useRef<(Participant | Stream)[]>([]); // Array of chat ref streams

  const [controlHeight, setControlHeight] = useState<number>(0); // Control height as number
  const [measuredControlBarHeightPx, setMeasuredControlBarHeightPx] =
    useState<number>(0);
  const isWideScreen = useRef<boolean>(false); // True if the screen is wide
  const isMediumScreen = useRef<boolean>(false); // True if the screen is medium
  const isSmallScreen = useRef<boolean>(false); // True if the screen is small
  const addGrid = useRef<boolean>(false); // True if the grid should be added
  const addAltGrid = useRef<boolean>(false); // True if the alt grid should be added

  const [gridRows, setGridRows] = useState<number>(0); // Grid rows as number
  const [gridCols, setGridCols] = useState<number>(0); // Grid columns as number
  const [altGridRows, setAltGridRows] = useState<number>(0); // Alt grid rows as number
  const [altGridCols, setAltGridCols] = useState<number>(0); // Alt grid columns as number
  const [numberPages, setNumberPages] = useState<number>(0); // Number of pages as number
  const currentStreams = useRef<(Participant | Stream)[]>([]); // Array of current streams

  const [showMiniView, setShowMiniView] = useState<boolean>(false); // True if the mini view should be shown
  const nStream = useRef<MediaStreamType | null>(null); // New stream as MediaStream or null
  const defer_receive = useRef<boolean>(false); // True if receiving the stream has been deferred
  const allAudioStreams = useRef<(Participant | Stream)[]>([]); // Array of all audio streams
  const remoteScreenStream = useRef<Stream[]>([]); // Array of remote screen streams

  const screenAudioProducer = useRef<Producer | null>(null); // Audio shared with the screen share, or null
  const supportsScreenAudio = useRef<boolean>(false); // The media server accepts screen-share audio
  const screenAudioEnabled = useRef<boolean>(true); // Ask for the screen's audio when sharing (web only)
  const screenAudioMode = useRef<ScreenAudioMode>('ask'); // Offer "Screen + audio" before sharing (web only)
  const screenProducer = useRef<Producer | null>(null); // Screen producer as Producer or null
  const localScreenProducer = useRef<Producer | null>(null); // Local screen producer as Producer or null
  const gotAllVids = useRef<boolean>(false); // True if all videos have been received
  const paginationHeightWidth = useRef<number>(40); // Pagination height/width as number
  const paginationDirection = useRef<'horizontal' | 'vertical'>('horizontal'); // Pagination direction as string

  const gridSizes = useRef<GridSizes>({
    gridWidth: 0,
    gridHeight: 0,
    altGridWidth: 0,
    altGridHeight: 0,
  }); // Grid sizes with type GridSizes
  const [, setGridSizesVersion] = useState<number>(0);

  const screenForceFullDisplay = useRef<boolean>(false); // True if the screen should be forced to full display
  const mainGridStream = useRef<JSX.Element[]>([]); // Array of main grid streams as JSX.Element[]
  const [otherGridStreams, setOtherGridStreams] = useState<JSX.Element[][]>([
    [],
    [],
  ]); // Other grid streams as 2D array of JSX.Element[]
  const audioOnlyStreams = useRef<JSX.Element[]>([]); // Array of audio-only streams
  const [translationStreams, setTranslationStreams] = useState<JSX.Element[]>([]); // Array of translation audio streams

  const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([]); // Video inputs as array of MediaDeviceInfo
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]); // Audio inputs as array of MediaDeviceInfo
  const [meetingProgressTime, setMeetingProgressTime] =
    useState<string>('00:00:00'); // Meeting progress time as string
  const meetingElapsedTime = useRef<number>(0); // Meeting elapsed time as number

  const ref_participants = useRef<Participant[]>([]); // Array of participants as Participant[]

  // All Participants - Room Details
  const participantsAll = useRef<Participant[]>([]); // All participants as an array of Participant

  //update Room Details Functions
  const updateValidated = (value: boolean) => {
    setValidated(value);
  };

  const updateSocket = (value: Socket) => {
    socket.current = value;
    closeIfGone();
  };

  const updateLocalSocket = (value: Socket | null) => {
    localSocket.current = value;
    closeIfGone();
  };

  const updateDevice = (value: Device | null) => {
    device.current = value;
  };

  const updateApiUserName = (value: string) => {
    apiUserName.current = value;
  };

  const updateApiToken = (value: string) => {
    apiToken.current = value;
  };

  const updateLink = (value: string) => {
    link.current = value;
  };

  const updateRoomName = (value: string) => {
    roomName.current = value;
  };

  const updateMember = (value: string) => {
    if (value.length > 0 && value.includes('_')) {
      updateIslevel(value.split('_')[1]);
      value = value.split('_')[0];
    }
    member.current = value;
  };

  const updateAdminPasscode = (value: string) => {
    adminPasscode.current = value;
  };

  const updateIslevel = (value: string) => {
    islevel.current = value;
  };

  const updateCoHost = (value: string) => {
    coHost.current = value;
  };

  const updateCoHostResponsibility = (value: CoHostResponsibility[]) => {
    coHostResponsibility.current = value;
  };

  const updateYouAreCoHost = (value: boolean) => {
    youAreCoHost.current = value;
  };

  const updateYouAreHost = (value: boolean) => {
    youAreHost.current = value;
  };

  const updateConfirmedToRecord = (value: boolean) => {
    confirmedToRecord.current = value;
  };

  const updateMeetingDisplayType = (value: string) => {
    meetingDisplayType.current = value;
  };

  const updateMeetingVideoOptimized = (value: boolean) => {
    meetingVideoOptimized.current = value;
  };

  const updateEventType = (value: EventType) => {
    eventType.current = value;
    if (value !== 'none' && value !== 'chat' && value !== 'broadcast') {
      //update the display type

      try {
        setTimeout(() => {
          onResize();
        }, 1000);
      } catch {
        // Do nothing
      }
    }
  };

  const updateParticipants = (value: Participant[]) => {
    participants.current = value;
    filteredParticipants.current = value;
    participantsCounter.current = value.length;
  };

  const updateParticipantsCounter = (value: number) => {
    participantsCounter.current = value;
  };

  const updateParticipantsFilter = (value: string) => {
    participantsFilter.current = value;
  };

  const updateRecordingAudioPausesLimit = (value: number) => {
    recordingAudioPausesLimit.current = value;
  };

  const updateRecordingAudioPausesCount = (value: number) => {
    recordingAudioPausesCount.current = value;
  };

  const updateRecordingAudioSupport = (value: boolean) => {
    recordingAudioSupport.current = value;
  };

  const updateRecordingAudioPeopleLimit = (value: number) => {
    recordingAudioPeopleLimit.current = value;
  };

  const updateRecordingAudioParticipantsTimeLimit = (value: number) => {
    recordingAudioParticipantsTimeLimit.current = value;
  };

  const updateRecordingVideoPausesCount = (value: number) => {
    recordingVideoPausesCount.current = value;
  };

  const updateRecordingVideoPausesLimit = (value: number) => {
    recordingVideoPausesLimit.current = value;
  };

  const updateRecordingVideoSupport = (value: boolean) => {
    recordingVideoSupport.current = value;
  };

  const updateRecordingVideoPeopleLimit = (value: number) => {
    recordingVideoPeopleLimit.current = value;
  };

  const updateRecordingVideoParticipantsTimeLimit = (value: number) => {
    recordingVideoParticipantsTimeLimit.current = value;
  };

  const updateRecordingAllParticipantsSupport = (value: boolean) => {
    recordingAllParticipantsSupport.current = value;
  };

  const updateRecordingVideoParticipantsSupport = (value: boolean) => {
    recordingVideoParticipantsSupport.current = value;
  };

  const updateRecordingAllParticipantsFullRoomSupport = (value: boolean) => {
    recordingAllParticipantsFullRoomSupport.current = value;
  };

  const updateRecordingVideoParticipantsFullRoomSupport = (value: boolean) => {
    recordingVideoParticipantsFullRoomSupport.current = value;
  };

  const updateRecordingPreferredOrientation = (value: string) => {
    recordingPreferredOrientation.current = value;
  };

  const updateRecordingSupportForOtherOrientation = (value: boolean) => {
    recordingSupportForOtherOrientation.current = value;
  };

  const updateRecordingMultiFormatsSupport = (value: boolean) => {
    recordingMultiFormatsSupport.current = value;
  };

  const updateScreenAudioProducer = (value: Producer | null) => {
    screenAudioProducer.current = value;
  };

  const updateSupportsScreenAudio = (value: boolean) => {
    supportsScreenAudio.current = value;
  };

  const updateScreenAudioEnabled = (value: boolean) => {
    screenAudioEnabled.current = value;
  };

  const updateScreenAudioMode = (value: ScreenAudioMode) => {
    screenAudioMode.current = value;
  };

  const updateUserRecordingParams = (value: UserRecordingParams) => {
    userRecordingParams.current = value;
  };

  const updateCanRecord = (value: boolean) => {
    canRecord.current = value;
  };

  const updateStartReport = (value: boolean) => {
    startReport.current = value;
  };

  const updateEndReport = (value: boolean) => {
    endReport.current = value;
  };

  const updateRecordTimerInterval = (value: NodeJS.Timeout | null) => {
    recordTimerInterval.current = value;
    closeIfGone();
  };

  const updateRecordStartTime = (value: number) => {
    recordStartTime.current = value;
  };

  const updateRecordElapsedTime = (value: number) => {
    recordElapsedTime.current = value;
  };

  const updateIsTimerRunning = (value: boolean) => {
    isTimerRunning.current = value;
  };

  const updateCanPauseResume = (value: boolean) => {
    canPauseResume.current = value;
  };

  const updateRecordChangeSeconds = (value: number) => {
    recordChangeSeconds.current = value;
  };

  const updatePauseLimit = (value: number) => {
    pauseLimit.current = value;
  };

  const updatePauseRecordCount = (value: number) => {
    pauseRecordCount.current = value;
  };

  const updateCanLaunchRecord = (value: boolean) => {
    canLaunchRecord.current = value;
  };

  const updateStopLaunchRecord = (value: boolean) => {
    stopLaunchRecord.current = value;
  };

  const updateParticipantsAll = (value: Participant[]) => {
    participantsAll.current = value;
  };

  const updateConsume_sockets = (value: ConsumeSocket[]) => {
    consume_sockets.current = value;
    closeIfGone();
  };

  const updateRtpCapabilities = (value: RtpCapabilities | null) => {
    rtpCapabilities.current = value;
  };

  const updateRoomRecvIPs = (value: string[]) => {
    roomRecvIPs.current = value;
  };

  const updateMeetingRoomParams = (value: MeetingRoomParams | null) => {
    meetingRoomParams.current = value;
  };

  const updateItemPageLimit = (value: number) => {
    itemPageLimit.current = value;
  };

  const updateAudioOnlyRoom = (value: boolean) => {
    audioOnlyRoom.current = value;
  };

  const updateAddForBasic = (value: boolean) => {
    addForBasic.current = value;
  };

  const updateScreenPageLimit = (value: number) => {
    screenPageLimit.current = value;
  };

  const updateShareScreenStarted = (value: boolean) => {
    shareScreenStarted.current = value;
  };

  const updateShared = (value: boolean) => {
    shared.current = value;
    setScreenShareActive(value);
  };

  const updateTargetOrientation = (value: string) => {
    targetOrientation.current = value;
  };

  const updateTargetResolution = (value: string) => {
    targetResolution.current = value;
  };

  const updateTargetResolutionHost = (value: string) => {
    targetResolutionHost.current = value;
  };

  const updateVidCons = (value: VidCons) => {
    vidCons.current = value;
  };

  const updateFrameRate = (value: number) => {
    frameRate.current = value;
  };

  const updateHParams = (value: HParamsType) => {
    hParams.current = value;
  };

  const updateVParams = (value: VParamsType) => {
    vParams.current = value;
  };

  const updateScreenParams = (value: ScreenParamsType) => {
    screenParams.current = value;
  };

  const updateAParams = (value: AParamsType) => {
    aParams.current = value;
  };

  const updateFirstAll = (value: boolean) => {
    firstAll.current = value;
  };

  const updateUpdateMainWindow = (value: boolean) => {
    updateMainWindow.current = value;
  };

  const updateFirst_round = (value: boolean) => {
    first_round.current = value;
  };

  const updateLandScaped = (value: boolean) => {
    landScaped.current = value;
  };

  const updateLock_screen = (value: boolean) => {
    lock_screen.current = value;
  };

  const updateScreenId = (value: string) => {
    screenId.current = value;
  };

  /**
   * Coalesced media-change notifier. Several updaters fire in the same tick
   * during a single transition (a new consumer touches consumerTransports and
   * allVideoStreams), so reasons are batched into one microtask-deferred call
   * rather than delivered N times.
   */
  const pendingMediaReasons = useRef<Set<string>>(new Set());
  const mediaNotifyQueued = useRef(false);
  const notifyMediaChanged = (reason: string) => {
    if (!onMediaChanged) return;
    pendingMediaReasons.current.add(reason);
    if (mediaNotifyQueued.current) return;
    mediaNotifyQueued.current = true;
    Promise.resolve().then(() => {
      mediaNotifyQueued.current = false;
      const reasons = Array.from(pendingMediaReasons.current);
      pendingMediaReasons.current.clear();
      try {
        onMediaChanged({
          reasons,
          parameters: { ...getAllParams(), ...mediaSFUFunctions() },
        });
      } catch {
        // A consumer's observer must never break the media path.
      }
    });
  };
  const updateAllVideoStreams = (value: (Participant | Stream)[]) => {
    allVideoStreams.current = value;
    notifyMediaChanged('video-streams');
  };

  const updateNewLimitedStreams = (value: (Participant | Stream)[]) => {
    newLimitedStreams.current = value;
  };

  const updateNewLimitedStreamsIDs = (value: string[]) => {
    newLimitedStreamsIDs.current = value;
  };

  const updateActiveSounds = (value: string[]) => {
    activeSounds.current = value;
  };

  const updateScreenShareIDStream = (value: string) => {
    screenShareIDStream.current = value;
  };

  const updateScreenShareNameStream = (value: string) => {
    screenShareNameStream.current = value;
  };

  const updateAdminIDStream = (value: string) => {
    adminIDStream.current = value;
  };

  const updateAdminNameStream = (value: string) => {
    adminNameStream.current = value;
  };

  const updateYouYouStream = (value: (Participant | Stream)[]) => {
    youYouStream.current = value;
  };

  const updateYouYouStreamIDs = (value: string[]) => {
    youYouStreamIDs.current = value;
  };

  const updateLocalStream = (value: MediaStreamType | null) => {
    localStream.current = value;
    closeIfGone();
  };

  const updateRecordStarted = (value: boolean) => {
    recordStarted.current = value;
  };

  const updateRecordResumed = (value: boolean) => {
    recordResumed.current = value;
  };

  const updateRecordPaused = (value: boolean) => {
    recordPaused.current = value;
  };

  const updateRecordStopped = (value: boolean) => {
    recordStopped.current = value;
  };

  const updateAdminRestrictSetting = (value: boolean) => {
    adminRestrictSetting.current = value;
  };

  const updateVideoRequestState = (value: string | null) => {
    videoRequestState.current = value;
  };

  const updateVideoRequestTime = (value: number) => {
    videoRequestTime.current = value;
  };

  const updateVideoAction = (value: boolean) => {
    videoAction.current = value;
  };

  const updateLocalStreamVideo = (value: MediaStreamType | null) => {
    localStreamVideo.current = value;
    closeIfGone();
    notifyMediaChanged('local-video');
  };

  const updateUserDefaultVideoInputDevice = (value: string) => {
    userDefaultVideoInputDevice.current = value;
  };

  const updateCurrentFacingMode = (value: string) => {
    currentFacingMode.current = value;
  };

  const updatePrevFacingMode = (value: string) => {
    prevFacingMode.current = value;
  };

  const updateDefVideoID = (value: string) => {
    defVideoID.current = value;
  };

  const updateAllowed = (value: boolean) => {
    allowed.current = value;
  };

  const updateDispActiveNames = (value: string[]) => {
    dispActiveNames.current = value;
  };

  const updateP_dispActiveNames = (value: string[]) => {
    p_dispActiveNames.current = value;
  };

  const updateActiveNames = (value: string[]) => {
    activeNames.current = value;
  };

  const updatePrevActiveNames = (value: string[]) => {
    prevActiveNames.current = value;
  };

  const updateP_activeNames = (value: string[]) => {
    p_activeNames.current = value;
  };

  const updateMembersReceived = (value: boolean) => {
    membersReceived.current = value;
  };

  const updateDeferScreenReceived = (value: boolean) => {
    deferScreenReceived.current = value;
  };

  const updateHostFirstSwitch = (value: boolean) => {
    hostFirstSwitch.current = value;
  };

  const updateMicAction = (value: boolean) => {
    micAction.current = value;
  };

  const updateScreenAction = (value: boolean) => {
    screenAction.current = value;
  };

  const updateChatAction = (value: boolean) => {
    chatAction.current = value;
  };

  const updateAudioRequestState = (value: string | null) => {
    audioRequestState.current = value;
  };

  const updateScreenRequestState = (value: string | null) => {
    screenRequestState.current = value;
  };

  const updateChatRequestState = (value: string | null) => {
    chatRequestState.current = value;
  };

  const updateAudioRequestTime = (value: number) => {
    audioRequestTime.current = value;
  };

  const updateScreenRequestTime = (value: number) => {
    screenRequestTime.current = value;
  };

  const updateChatRequestTime = (value: number) => {
    chatRequestTime.current = value;
  };

  const updateOldSoundIds = (value: string[]) => {
    oldSoundIds.current = value;
  };

  const updatehostLabel = (value: string) => {
    hostLabel.current = value;
  };

  const updateMainScreenFilled = (value: boolean) => {
    mainScreenFilled.current = value;
  };

  const updateLocalStreamScreen = (value: MediaStreamType | null) => {
    localStreamScreen.current = value;
    closeIfGone();
    notifyMediaChanged('screen-share');
  };

  const updateScreenAlreadyOn = (value: boolean) => {
    setScreenAlreadyOn(value);
  };

  const updateChatAlreadyOn = (value: boolean) => {
    setChatAlreadyOn(value);
  };

  const updateRedirectURL = (value: string) => {
    redirectURL.current = value;
  };

  const updateOldAllStreams = (value: (Participant | Stream)[]) => {
    oldAllStreams.current = value;
    notifyMediaChanged('video-streams');
  };

  const updateAdminVidID = (value: string) => {
    adminVidID.current = value;
  };

  const updateStreamNames = (value: Stream[]) => {
    streamNames.current = value;
  };

  const updateNon_alVideoStreams = (value: Participant[]) => {
    non_alVideoStreams.current = value;
  };

  const updateSortAudioLoudness = (value: boolean) => {
    sortAudioLoudness.current = value;
  };

  const updateAudioDecibels = (value: AudioDecibels[]) => {
    audioDecibels.current = value;
  };

  const updateMixed_alVideoStreams = (value: (Participant | Stream)[]) => {
    mixed_alVideoStreams.current = value;
  };

  const updateNon_alVideoStreams_muted = (value: Participant[]) => {
    non_alVideoStreams_muted.current = value;
  };

  const updatePaginatedStreams = (value: (Participant | Stream)[][]) => {
    paginatedStreams.current = value;
  };

  const updateLocalStreamAudio = (value: MediaStreamType | null) => {
    localStreamAudio.current = value;
    closeIfGone();
    notifyMediaChanged('local-audio');
  };

  const updateDefAudioID = (value: string) => {
    defAudioID.current = value;
  };

  const updateUserDefaultAudioInputDevice = (value: string) => {
    userDefaultAudioInputDevice.current = value;
  };

  const updateUserDefaultAudioOutputDevice = (value: string) => {
    userDefaultAudioOutputDevice.current = value;
  };

  const updatePrevAudioInputDevice = (value: string) => {
    prevAudioInputDevice.current = value;
  };

  const updatePrevVideoInputDevice = (value: string) => {
    prevVideoInputDevice.current = value;
  };

  const updateAudioPaused = (value: boolean) => {
    audioPaused.current = value;
  };

  const updateMainScreenPerson = (value: string) => {
    mainScreenPerson.current = value;
  };

  const updateAdminOnMainScreen = (value: boolean) => {
    adminOnMainScreen.current = value;
  };

  const updateScreenStates = (value: ScreenState[]) => {
    screenStates.current = value;
  };

  const updatePrevScreenStates = (value: ScreenState[]) => {
    prevScreenStates.current = value;
  };

  const updateUpdateDateState = (value: number | null) => {
    updateDateState.current = value;
  };

  const updateLastUpdate = (value: number | null) => {
    lastUpdate.current = value;
  };

  const updateNForReadjustRecord = (value: number) => {
    nForReadjustRecord.current = value;
  };

  const updateFixedPageLimit = (value: number) => {
    fixedPageLimit.current = value;
  };

  const updateRemoveAltGrid = (value: boolean) => {
    removeAltGrid.current = value;
  };

  const updateNForReadjust = (value: number) => {
    nForReadjust.current = value;
  };

  const updateLastReorderTime = (value: number) => {
    lastReorderTime.current = value;
  };

  const updateAudStreamNames = (value: Stream[]) => {
    audStreamNames.current = value;
  };

  const updateCurrentUserPage = (value: number) => {
    currentUserPage.current = value;
  };

  const updateMainHeightWidth = (value: number) => {
    setMainHeightWidth((current) => (current === value ? current : value));
  };

  const updatePrevMainHeightWidth = (value: number) => {
    prevMainHeightWidth.current = value;
  };

  const updatePrevDoPaginate = (value: boolean) => {
    prevDoPaginate.current = value;
  };

  const updateDoPaginate = (value: boolean) => {
    doPaginate.current = value;
  };

  const updateShareEnded = (value: boolean) => {
    shareEnded.current = value;
  };

  const updateLStreams = (value: (Participant | Stream)[]) => {
    lStreams.current = value;
  };

  const updateChatRefStreams = (value: (Participant | Stream)[]) => {
    chatRefStreams.current = value;
  };

  const updateControlHeight = (value: number) => {
    setControlHeight(value);
  };

  const updateIsWideScreen = (value: boolean) => {
    isWideScreen.current = value;
  };

  const updateIsMediumScreen = (value: boolean) => {
    isMediumScreen.current = value;
  };

  const updateIsSmallScreen = (value: boolean) => {
    isSmallScreen.current = value;
  };

  const updateAddGrid = (value: boolean) => {
    addGrid.current = value;
  };

  const updateAddAltGrid = (value: boolean) => {
    addAltGrid.current = value;
  };

  const updateGridRows = (value: number) => {
    setGridRows(value);
  };

  const updateGridCols = (value: number) => {
    setGridCols(value);
  };

  const updateAltGridRows = (value: number) => {
    setAltGridRows(value);
  };

  const updateAltGridCols = (value: number) => {
    setAltGridCols(value);
  };

  const updateNumberPages = (value: number) => {
    setNumberPages(value);
  };

  const updateCurrentStreams = (value: (Participant | Stream)[]) => {
    currentStreams.current = value;
  };

  const updateShowMiniView = (value: boolean) => {
    setShowMiniView(value);
  };

  const updateNStream = (value: MediaStreamType | null) => {
    nStream.current = value;
  };

  const updateDefer_receive = (value: boolean) => {
    defer_receive.current = value;
  };

  const updateAllAudioStreams = (value: (Participant | Stream)[]) => {
    allAudioStreams.current = value;
    notifyMediaChanged('audio-streams');
  };

  const updateRemoteScreenStream = (value: Stream[]) => {
    remoteScreenStream.current = value;
  };

  const updateScreenProducer = (value: Producer | null) => {
    screenProducer.current = value;
  };

  const updateLocalScreenProducer = (value: Producer | null) => {
    localScreenProducer.current = value;
  };

  const updateGotAllVids = (value: boolean) => {
    gotAllVids.current = value;
  };

  const updatePaginationHeightWidth = (value: number) => {
    paginationHeightWidth.current = value;
  };

  const updatePaginationDirection = (value: 'horizontal' | 'vertical') => {
    paginationDirection.current = value;
  };

  const updateGridSizes = (value: GridSizes) => {
    const previous = gridSizes.current;
    if (
      previous.gridWidth === value.gridWidth &&
      previous.gridHeight === value.gridHeight &&
      previous.altGridWidth === value.altGridWidth &&
      previous.altGridHeight === value.altGridHeight
    ) {
      return;
    }

    gridSizes.current = value;
    setGridSizesVersion((version) => version + 1);
  };

  const updateScreenForceFullDisplay = (value: boolean) => {
    screenForceFullDisplay.current = value;
  };

  const updateMainGridStream = (value: JSX.Element[]) => {
    mainGridStream.current = value;
  };

  const updateOtherGridStreams = (value: JSX.Element[][]) => {
    setOtherGridStreams(value);
  };

  const updateAudioOnlyStreams = (value: JSX.Element[]) => {
    audioOnlyStreams.current = value;
    notifyMediaChanged('audio-streams');
  };

  const updateTranslationStreams = (value: JSX.Element[]) => {
    setTranslationStreams(value);
  };

  const addTranslationStream = (element: JSX.Element) => {
    setTranslationStreams((prev) => [...prev, element]);
  };

  const removeTranslationStream = (producerId: string) => {
    setTranslationStreams((prev) => prev.filter((element) => element.key !== `translation-${producerId}`));
  };

  const updateVideoInputs = (value: MediaDeviceInfo[]) => {
    setVideoInputs(value);
  };

  const updateAudioInputs = (value: MediaDeviceInfo[]) => {
    setAudioInputs(value);
  };

  const updateMeetingProgressTime = (value: string) => {
    setMeetingProgressTime(value);
  };

  const updateMeetingElapsedTime = (value: number) => {
    meetingElapsedTime.current = value;
  };

  const updateRef_participants = (value: Participant[]) => {
    ref_participants.current = value;
  };

  // Messages
  const messages = useRef<Message[]>(
    useSeed && seedData?.messages ? seedData.messages : [],
  ); // Messages array of type Message[]

  const startDirectMessage = useRef<boolean>(false); // Start direct message as boolean
  const directMessageDetails = useRef<Participant | null>(null); // Direct message details, type Participant or null

  const [showMessagesBadge, setShowMessagesBadge] = useState<boolean>(false); // True if the messages badge should be shown as boolean

  // Event settings related variables
  const audioSetting = useRef<string>('allow'); // User's audio setting as string
  const videoSetting = useRef<string>('allow'); // User's video setting as string
  const screenshareSetting = useRef<string>('allow'); // User's screenshare setting as string
  const chatSetting = useRef<string>('allow'); // User's chat setting as string

  // Display settings related variables
  const displayOption = useRef<string>(
    meetingDisplayType.current ? meetingDisplayType.current : 'media',
  ); // Display option as string

  const autoWave = useRef<boolean>(returnUI !== false); // Auto wave setting as boolean

  const forceFullDisplay = useRef<boolean>(
    eventType.current === 'webinar' || eventType.current === 'conference'
      ? false
      : true,
  ); // Force full display setting as boolean

  const prevForceFullDisplay = useRef<boolean>(false); // Previous force full display setting as boolean
  const prevMeetingDisplayType = useRef<string>('video'); // Previous meeting display type as string

  // Waiting room
  const waitingRoomFilter = useRef<string>(''); // Filter for the waiting room as string

  const waitingRoomList = useRef<WaitingRoomParticipant[]>(
    useSeed && seedData?.waitingList ? seedData.waitingList : [],
  ); // Waiting room list as array of WaitingRoomParticipant

  const waitingRoomCounter = useRef<number>(0); // Waiting room counter as number

  const filteredWaitingRoomList = useRef<WaitingRoomParticipant[]>(
    waitingRoomList.current,
  ); // Filtered waiting room list as array of WaitingRoomParticipant

  // Requests
  const requestFilter = useRef<string>(''); // Filter for the requests as string
  const requestList = useRef<Request[]>(
    useSeed && seedData?.requests ? seedData.requests : [],
  ); // Request list as array of Request[]

  const requestCounter = useRef<number>(0); // Request counter as number
  const filteredRequestList = useRef<Request[]>(requestList.current); // Filtered request list as array of Request[]

  // Panelists/permissions
  const panelists = useRef<Participant[]>([]);
  const panelistsFocused = useRef<boolean>(false);
  const muteOthersMic = useRef<boolean>(false);
  const muteOthersCamera = useRef<boolean>(false);
  const permissionConfig = useRef<any>(null);

  // Translation
  const translationConfig = useRef<TranslationRoomConfig | null>(null);
  const translationSupported = useRef<boolean>(false);
  const [translationSupportedState, setTranslationSupportedState] =
    useState<boolean>(false);
  const [translationUiVersion, setTranslationUiVersion] = useState(0);
  const mySpokenLanguage = useRef<string>('en');
  const mySpokenLanguageEnabled = useRef<boolean>(false);
  const myDefaultOutputLanguage = useRef<string | null>(null);
  const listenPreferences = useRef<Map<string, string>>(new Map());
  const translationProducerMap = useRef<TranslationProducerMap>({});
  const activeTranslationProducerIds = useRef<Set<string>>(new Set());
  const availableTranslationChannels = useRef<
    Record<string, { languages: string[]; originalProducerId: string }>
  >({});
  const participantTranslationStates = useRef<
    Map<string, TranslationMemberStateData['state']>
  >(new Map());
  const translationTranscripts = useRef<TranslationTranscriptData[]>([]);
  const showSubtitlesOnCards = useRef<boolean>(true);
  const speakerTranslationStates = useRef<
    Map<
      string,
      {
        speakerId: string;
        speakerName: string;
        inputLanguage: string;
        outputLanguage: string;
        originalProducerId: string;
        enabled: boolean;
      }
    >
  >(new Map());
  const listenerTranslationPreferences = useRef<{
    perSpeaker: Map<
      string,
      { speakerId: string; language: string | null; wantOriginal: boolean }
    >;
    globalLanguage: string | null;
  }>({
    perSpeaker: new Map(),
    globalLanguage: null,
  });
  const listenerTranslationOverrides = useRef<
    Map<string, { speakerId: string; wantOriginal: boolean; preferredLanguage?: string }>
  >(new Map());

  // Total requests and waiting room
  const totalReqWait = useRef<number>(0); // Total requests and waiting room as number

  // Show Alert modal
  const [alertVisible, setAlertVisible] = useState<boolean>(false); // True if the alert is visible as boolean
  const [alertMessage, setAlertMessage] = useState<string>(''); // Alert message as string
  const [alertType, setAlertType] = useState<'success' | 'danger'>('success'); // Alert type with specific string values
  const [alertDuration, setAlertDuration] = useState<number>(3000); // Alert duration in milliseconds as number

  // Progress Timer
  const [progressTimerVisible] = useState<boolean>(true); // True if the progress timer is visible as boolean
  const [progressTimerValue] = useState<number>(0); // Progress timer value as number

  // Menu modals
  const [isMenuModalVisible, setIsMenuModalVisible] = useState<boolean>(false); // True if the menu modal is visible as boolean
  const [isRecordingModalVisible, setIsRecordingModalVisible] =
    useState<boolean>(false); // True if the recording modal is visible as boolean
  const [isSettingsModalVisible, setIsSettingsModalVisible] =
    useState<boolean>(false); // True if the settings modal is visible as boolean
  const [isRequestsModalVisible, setIsRequestsModalVisible] =
    useState<boolean>(false); // True if the requests modal is visible as boolean
  const [, setRequestUiVersion] = useState<number>(0);
  const [isWaitingModalVisible, setIsWaitingModalVisible] =
    useState<boolean>(false); // True if the waiting room modal is visible as boolean
  const [isCoHostModalVisible, setIsCoHostModalVisible] =
    useState<boolean>(false); // True if the co-host modal is visible as boolean
  const [isMediaSettingsModalVisible, setIsMediaSettingsModalVisible] =
    useState<boolean>(false); // True if the media settings modal is visible as boolean
  const [isDisplaySettingsModalVisible, setIsDisplaySettingsModalVisible] =
    useState<boolean>(false); // True if the display settings modal is visible as boolean
  const [activeSidebarContent, setActiveSidebarContent] =
    useState<NativeSidebarContent>('none');
  const [sidebarNavigationStack, setSidebarNavigationStack] = useState<
    NativeSidebarContent[]
  >([]);
  const attachedSidebarVisible = shouldAttachSidebar && activeSidebarContent !== 'none';
  const mainContentWidthFraction = React.useMemo(
    () =>
      attachedSidebarVisible
        ? Math.max((windowWidth - sidebarPanelWidth) / Math.max(windowWidth, 1), 0.45)
        : 1,
    [attachedSidebarVisible, sidebarPanelWidth, windowWidth],
  );

  // Other Modals
  const [isParticipantsModalVisible, setIsParticipantsModalVisible] =
    useState<boolean>(false); // True if the participants modal is visible as boolean
  const [isMessagesModalVisible, setIsMessagesModalVisible] =
    useState<boolean>(false); // True if the messages modal is visible as boolean
  const [isPanelistsModalVisible, setIsPanelistsModalVisible] =
    useState<boolean>(false); // True if the panelists modal is visible as boolean
  const [isPermissionsModalVisible, setIsPermissionsModalVisible] =
    useState<boolean>(false); // True if the permissions modal is visible as boolean
  const [isConfirmExitModalVisible, setIsConfirmExitModalVisible] =
    useState<boolean>(false); // True if the confirm exit modal is visible as boolean
  const [isConfirmHereModalVisible, setIsConfirmHereModalVisible] =
    useState<boolean>(false); // True if the confirm here modal is visible as boolean
  const [isShareEventModalVisible, setIsShareEventModalVisible] =
    useState<boolean>(false); // True if the share event modal is visible as boolean
  const [isLoadingModalVisible, setIsLoadingModalVisible] =
    useState<boolean>(false); // True if the loading modal is visible as boolean

  // Recording-related variables
  const recordingMediaOptions = useRef<string>('video'); // Media type for recording as string
  const recordingAudioOptions = useRef<string>('all'); // Audio options for recording as string
  const recordingVideoOptions = useRef<string>('all'); // Video options for recording as string
  const recordingVideoType = useRef<string>('fullDisplay'); // Type of video for recording as string
  const recordingVideoOptimized = useRef<boolean>(false); // Whether video recording is optimized as boolean
  const recordingDisplayType = useRef<'media' | 'video' | 'all'>('media'); // Type of recording display as specific string values
  const recordingAddHLS = useRef<boolean>(true); // Whether to add HLS for recording as boolean
  const recordingNameTags = useRef<boolean>(true); // Whether to include name tags in recording as boolean

  const [recordingBackgroundColor, setRecordingBackgroundColor] =
    useState<string>('#83c0e9'); // Background color for recording as string
  const [recordingNameTagsColor, setRecordingNameTagsColor] =
    useState<string>('#ffffff'); // Name tag color for recording as string

  const recordingAddText = useRef<boolean>(false); // Whether to add text to recording as boolean
  const recordingCustomText = useRef<string>('Add Text'); // Custom text for recording as string
  const recordingCustomTextPosition = useRef<string>('top'); // Custom text position for recording as string

  const [recordingCustomTextColor, setRecordingCustomTextColor] =
    useState<string>('#ffffff'); // Custom text color for recording as string

  const recordingOrientationVideo = useRef<string>('landscape'); // Orientation for video recording as string
  const clearedToResume = useRef<boolean>(true); // True if cleared to resume recording as boolean
  const clearedToRecord = useRef<boolean>(true); // True if cleared to record as boolean
  const [recordState, setRecordState] = useState<string>('green'); // Recording state with specific values

  const [showRecordButtons, setShowRecordButtons] = useState<boolean>(false); // Show record buttons as boolean
  const [recordingProgressTime, setRecordingProgressTime] =
    useState<string>('00:00:00'); // Recording progress time as string
  const [audioSwitching, setAudioSwitching] = useState<boolean>(false); // True if audio is switching as boolean
  const [videoSwitching, setVideoSwitching] = useState<boolean>(false); // True if video is switching as boolean

  // Media-related variables
  const videoAlreadyOn = useRef<boolean>(false); // True if video is already on as boolean
  const audioAlreadyOn = useRef<boolean>(false); // True if audio is already on as boolean

  const componentSizes = useRef<ComponentSizes>({
    // Component sizes as ComponentSizes
    mainHeight: 0,
    otherHeight: 0,
    mainWidth: 0,
    otherWidth: 0,
  }); // Component sizes
  const [componentSizesVersion, setComponentSizesVersion] = useState<number>(0);

  // Permissions-related variables
  const [hasCameraPermission, setHasCameraPermission] =
    useState<boolean>(false); // True if the user has camera permission
  const [hasAudioPermission, setHasAudioPermission] = useState<boolean>(false); // True if the user has audio permission

  // Transports-related variables
  const transportCreated = useRef<boolean>(false); // True if the transport has been created
  const localTransportCreated = useRef<boolean>(false); // True if the local transport has been created
  const transportCreatedVideo = useRef<boolean>(false); // True if the transport has been created for video
  const transportCreatedAudio = useRef<boolean>(false); // True if the transport has been created for audio
  const transportCreatedScreen = useRef<boolean>(false); // True if the transport has been created for screen share
  const producerTransport = useRef<Transport | null>(null); // Producer transport as Transport or null
  const localProducerTransport = useRef<Transport | null>(null); // Local producer transport as Transport or null
  const videoProducer = useRef<Producer | null>(null); // Video producer as Producer or null
  const localVideoProducer = useRef<Producer | null>(null); // Local video producer as Producer or null
  const params = useRef<ProducerOptions>({} as ProducerOptions); // Parameters for the producer as ProducerOptions
  const videoParams = useRef<ProducerOptions>({} as ProducerOptions); // Parameters for the video producer as ProducerOptions
  const audioParams = useRef<ProducerOptions>({} as ProducerOptions); // Parameters for the audio producer as ProducerOptions
  const audioProducer = useRef<Producer | null>(null); // Audio producer as Producer or null
  const audioLevel = useRef<number>(0); // Audio level as number, default 0 for muted
  const localAudioProducer = useRef<Producer | null>(null); // Local audio producer as Producer or null
  const consumerTransports = useRef<TransportType[]>([]); // Array of consumer transports
  const consumingTransports = useRef<string[]>([]); // Array of consuming transport IDs

  // Polls-related variables
  const polls = useRef<Poll[]>(
    useSeed && seedData?.polls ? seedData.polls : [],
  ); // Polls as array of Poll
  const poll = useRef<Poll | null>(null); // Single poll as Poll or null
  const [isPollModalVisible, setIsPollModalVisible] = useState<boolean>(false); // True if the poll modal should be shown
  const [pollUiVersion, setPollUiVersion] = useState<number>(0);
  const lastAutoOpenedPollId = useRef<string>('');

  // Background-related variables
  const customImage = useRef<string>(''); // Custom image as string or null
  const selectedImage = useRef<string>(''); // Selected image as string or null
  const segmentVideo = useRef<MediaStreamType | null>(null); // Segment video as MediaStream or null
  const selfieSegmentation = useRef<SelfieSegmentation | null>(null); // Selfie segmentation as SelfieSegmentation or null
  const pauseSegmentation = useRef<boolean>(false); // Pause segmentation as boolean
  const processedStream = useRef<MediaStreamType | null>(null); // Processed stream as MediaStream or null
  const keepBackground = useRef<boolean>(false); // Keep background as boolean
  const backgroundHasChanged = useRef<boolean>(false); // Background has changed as boolean
  const virtualStream = useRef<MediaStreamType | null>(null); // Virtual stream as MediaStream or null
  const mainCanvas = useRef<HTMLCanvasElement | null>(null); // Main canvas as HTMLCanvasElement or null
  const prevKeepBackground = useRef<boolean>(false); // Previous keep background setting as boolean
  const appliedBackground = useRef<boolean>(false); // Applied background as boolean
  const [isBackgroundModalVisible, setIsBackgroundModalVisible] =
    useState<boolean>(false); // True if the background modal should be shown
  const [isTranslationSettingsModalVisible, setIsTranslationSettingsModalVisible] =
    useState<boolean>(false); // True if the translation settings modal should be shown
  const autoClickBackground = useRef<boolean>(false); // Auto click background as boolean

  // Breakout rooms-related variables
  const breakoutRooms = useRef<BreakoutParticipant[][]>(
    useSeed && seedData?.breakoutRooms ? seedData.breakoutRooms : [],
  ); // Breakout rooms as array of arrays of BreakoutParticipant
  const currentRoomIndex = useRef<number>(0); // Current room index as number
  const canStartBreakout = useRef<boolean>(false); // True if the breakout room can be started
  const breakOutRoomStarted = useRef<boolean>(false); // True if the breakout room has started
  const breakOutRoomEnded = useRef<boolean>(false); // True if the breakout room has ended
  const hostNewRoom = useRef<number>(-1); // Host new room index as number
  const limitedBreakRoom = useRef<BreakoutParticipant[]>([]); // Limited breakout room as array of BreakoutParticipant
  const mainRoomsLength = useRef<number>(0); // Main rooms length as number
  const memberRoom = useRef<number>(-1); // Member room index as number
  const [isBreakoutRoomsModalVisible, setIsBreakoutRoomsModalVisible] =
    useState<boolean>(false); // True if the breakout rooms modal should be shown

  // Whiteboard-related variables
  const whiteboardUsers = useRef<WhiteboardUser[]>(
    useSeed && seedData?.whiteboardUsers ? seedData.whiteboardUsers : [],
  ); // Whiteboard users as array of WhiteboardUser
  const currentWhiteboardIndex = useRef<number | null>(null); // Current whiteboard index as number or null
  const canStartWhiteboard = useRef<boolean>(false); // True if the whiteboard can be started
  const whiteboardStarted = useRef<boolean>(false); // True if the whiteboard has started
  const whiteboardEnded = useRef<boolean>(false); // True if the whiteboard has ended
  const [whiteboardActive, setWhiteboardActive] = useState<boolean>(false);
  const whiteboardLimit = useRef<number>(itemPageLimit.current); // Whiteboard limit as number
  const [isWhiteboardModalVisible, setIsWhiteboardModalVisible] =
    useState<boolean>(false); // True if the whiteboard modal should be shown
  const [
    isConfigureWhiteboardModalVisible,
    setIsConfigureWhiteboardModalVisible,
  ] = useState<boolean>(false); // True if the configure whiteboard modal should be shown
  const shapes = useRef<Shape[]>([]); // Shapes as array of Shape
  const useImageBackground = useRef<boolean>(true); // Use image background as boolean
  const redoStack = useRef<Shape[]>([]); // Redo stack as array of Shape
  const undoStack = useRef<string[]>([]); // Undo stack as array of strings (e.g., action IDs)
  const canvasStream = useRef<MediaStreamType | null>(null); // Canvas stream as MediaStream or null
  const canvasWhiteboard = useRef<HTMLCanvasElement | null>(null); // Canvas reference as HTMLCanvasElement or null

  // Screenboard-related variables
  const canvasScreenboard = useRef<HTMLCanvasElement | null>(null); // Canvas screenboard as HTMLCanvasElement or null
  const processedScreenStream = useRef<MediaStreamType | null>(null); // Processed screen stream as MediaStream or null
  const annotateScreenStream = useRef<boolean>(false); // Annotate screen stream as boolean
  const mainScreenCanvas = useRef<HTMLCanvasElement | null>(null); // Main screen canvas as HTMLCanvasElement or null
  const [isScreenboardModalVisible, setIsScreenboardModalVisible] =
    useState<boolean>(false); // True if the screenboard modal should be shown

  // Update functions
  const updateMessages = (value: Message[]) => {
    messages.current = value;
  };

  const updateStartDirectMessage = (value: boolean) => {
    startDirectMessage.current = value;
  };

  const updateDirectMessageDetails = (value: Participant | null) => {
    directMessageDetails.current = value;
  };

  const updateShowMessagesBadge = (value: boolean) => {
    setShowMessagesBadge(value);
  };

  const updateAudioSetting = (value: string) => {
    audioSetting.current = value;
  };

  const updateVideoSetting = (value: string) => {
    videoSetting.current = value;
  };

  const updateScreenshareSetting = (value: string) => {
    screenshareSetting.current = value;
  };

  const updateChatSetting = (value: string) => {
    chatSetting.current = value;
  };

  const updateDisplayOption = (value: string) => {
    displayOption.current = value;
  };

  const updateAutoWave = (value: boolean) => {
    autoWave.current = value;
  };

  const updateForceFullDisplay = (value: boolean) => {
    forceFullDisplay.current = value;
  };

  const updateShowSubtitlesOnCards = (value: boolean) => {
    showSubtitlesOnCards.current = value;
    setTranslationUiVersion((current) => current + 1);
  };

  const updatePrevForceFullDisplay = (value: boolean) => {
    prevForceFullDisplay.current = value;
  };

  const updatePrevMeetingDisplayType = (value: string) => {
    prevMeetingDisplayType.current = value;
  };

  const updateWaitingRoomCounter = (value: number) => {
    waitingRoomCounter.current = value;
  };

  const updateWaitingRoomFilter = (value: string) => {
    waitingRoomFilter.current = value;
  };

  const updateWaitingRoomList = (value: WaitingRoomParticipant[]) => {
    waitingRoomList.current = value;
    filteredWaitingRoomList.current = value;
    waitingRoomCounter.current = value.length;
  };

  const updateRequestCounter = (value: number) => {
    requestCounter.current = value;
    setRequestUiVersion((current) => current + 1);
  };

  const updateRequestFilter = (value: string) => {
    requestFilter.current = value;
  };

  const updateRequestList = (value: Request[]) => {
    requestList.current = value;
    filteredRequestList.current = value;
    requestCounter.current = value.length;
    setRequestUiVersion((current) => current + 1);
  };

  const updateTotalReqWait = (value: number) => {
    totalReqWait.current = value;
  };

  const onWaitingRoomFilterChange = (value: string) => {
    //filter the waiting room list based on the value
    if (value !== '' && value.length > 0) {
      let filteredWaitingRoom = waitingRoomList.current.filter(
        (waitingRoom) => {
          return waitingRoom.name.toLowerCase().includes(value.toLowerCase());
        },
      );
      filteredWaitingRoomList.current = filteredWaitingRoom;
      waitingRoomCounter.current = filteredWaitingRoom.length;
    } else {
      filteredWaitingRoomList.current = waitingRoomList.current;
      waitingRoomCounter.current = waitingRoomList.current.length;
    }
  };

  const onRequestFilterChange = (value: string) => {
    //filter the request list based on the value
    if (value !== '' && value.length > 0) {
      let filteredRequest = requestList.current.filter((request: Request) => {
        return request!.name!.toLowerCase().includes(value.toLowerCase());
      });
      filteredRequestList.current = filteredRequest;
      requestCounter.current = filteredRequest.length;
    } else {
      filteredRequestList.current = requestList.current;
      requestCounter.current = requestList.current.length;
    }

    setRequestUiVersion((current) => current + 1);
  };

  const onParticipantsFilterChange = (value: string) => {
    //filter the participants list based on the value

    if (value !== '' && value.length > 0) {
      let filteredParts = participants.current.filter((participant) => {
        return participant.name.toLowerCase().includes(value.toLowerCase());
      });
      filteredParticipants.current = filteredParts;
      participantsCounter.current = filteredParts.length;
    } else {
      filteredParticipants.current = participants.current;
      participantsCounter.current = participants.current.length;
    }
  };

  const updateIsMenuModalVisible = (value: boolean) => {
    setIsMenuModalVisible(value);
  };

  const updateIsRecordingModalVisible = (value: boolean) => {
    setIsRecordingModalVisible(value);
    if (value === true) {
      updateConfirmedToRecord(false);
    } else {
      if (
        clearedToRecord.current === true &&
        clearedToResume.current === true &&
        recordStarted.current === true
      ) {
        updateShowRecordButtons(true);
      }
    }
  };

  const updateIsSettingsModalVisible = (value: boolean) => {
    setIsSettingsModalVisible(value);
  };

  const updateIsRequestsModalVisible = (value: boolean) => {
    setIsRequestsModalVisible(value);
  };

  const updateIsWaitingModalVisible = (value: boolean) => {
    setIsWaitingModalVisible(value);
  };

  const updateIsCoHostModalVisible = (value: boolean) => {
    setIsCoHostModalVisible(value);
  };

  const updateIsMediaSettingsModalVisible = (value: boolean) => {
    setIsMediaSettingsModalVisible(value);
  };

  const updateIsDisplaySettingsModalVisible = (value: boolean) => {
    setIsDisplaySettingsModalVisible(value);
  };

  const updateIsParticipantsModalVisible = (value: boolean) => {
    setIsParticipantsModalVisible(value);
  };

  const updateIsMessagesModalVisible = (value: boolean) => {
    setIsMessagesModalVisible(value);
    if (value === false) {
      updateShowMessagesBadge(false);
    }
  };

  const updateIsPanelistsModalVisible = (value: boolean) => {
    setIsPanelistsModalVisible(value);
  };

  const updateIsPermissionsModalVisible = (value: boolean) => {
    setIsPermissionsModalVisible(value);
  };

  const updateIsConfirmExitModalVisible = (value: boolean) => {
    setIsConfirmExitModalVisible(value);
  };

  const updateIsConfirmHereModalVisible = (value: boolean) => {
    setIsConfirmHereModalVisible(value);
  };

  const updateIsLoadingModalVisible = (value: boolean) => {
    setIsLoadingModalVisible(value);
  };

  const updateIsShareEventModalVisible = (value: boolean) => {
    setIsShareEventModalVisible(value);
  };

  const updatePanelists = (value: Participant[]) => {
    panelists.current = value;
  };

  const updatePanelistsFocused = (value: boolean) => {
    panelistsFocused.current = value;
  };

  const updateMuteOthersMic = (value: boolean) => {
    muteOthersMic.current = value;
  };

  const updateMuteOthersCamera = (value: boolean) => {
    muteOthersCamera.current = value;
  };

  const updatePermissionConfig = (value: any) => {
    permissionConfig.current = value;
  };

  const updateTranslationConfig = (value: TranslationRoomConfig | null) => {
    translationConfig.current = value;
    setTranslationUiVersion((current) => current + 1);
  };

  const updateTranslationSupported = (value: boolean) => {
    translationSupported.current = value;
    setTranslationSupportedState(value);
  };

  const updateMySpokenLanguage = (value: string) => {
    mySpokenLanguage.current = value;
    setTranslationUiVersion((current) => current + 1);
  };

  const updateMySpokenLanguageEnabled = (value: boolean) => {
    mySpokenLanguageEnabled.current = value;
    setTranslationUiVersion((current) => current + 1);
  };

  const updateMyDefaultOutputLanguage = (value: string | null) => {
    myDefaultOutputLanguage.current = value;
    setTranslationUiVersion((current) => current + 1);
  };

  const updateListenPreferences = (
    updater:
      | Map<string, string>
      | ((prev: Map<string, string>) => Map<string, string>),
  ) => {
    listenPreferences.current =
      updater instanceof Map ? updater : updater(listenPreferences.current);
    listenerTranslationPreferences.current = {
      ...listenerTranslationPreferences.current,
      perSpeaker: new Map(
        Array.from(listenPreferences.current.entries()).map(([speakerId, language]) => [
          speakerId,
          { speakerId, language, wantOriginal: false },
        ]),
      ),
    };
    listenerTranslationOverrides.current = new Map(
      Array.from(listenPreferences.current.entries()).map(([speakerId, language]) => [
        speakerId,
        { speakerId, wantOriginal: false, preferredLanguage: language },
      ]),
    );
    setTranslationUiVersion((current) => current + 1);
  };

  const updateTranslationProducerMap = (
    updater: (prev: TranslationProducerMap) => TranslationProducerMap,
  ) => {
    translationProducerMap.current = updater(translationProducerMap.current);
  };

  const updateAvailableTranslationChannels = (
    speakerId: string,
    languages: string[],
    originalProducerId: string,
  ) => {
    availableTranslationChannels.current = {
      ...availableTranslationChannels.current,
      [speakerId]: {
        languages,
        originalProducerId,
      },
    };
  };

  const updateParticipantTranslationState = (
    memberId: string,
    state: TranslationMemberStateData['state'],
  ) => {
    const next = new Map(participantTranslationStates.current);
    next.set(memberId, state);
    participantTranslationStates.current = next;
  };

  const updateTranscripts = (
    updater: (
      prev: TranslationTranscriptData[],
    ) => TranslationTranscriptData[],
  ) => {
    translationTranscripts.current = updater(translationTranscripts.current);
    setTranslationUiVersion((current) => current + 1);
  };

  const updateSpeakerTranslationState = (
    speakerId: string,
    outputLanguage: string | null,
    originalProducerId: string,
  ) => {
    const next = new Map(speakerTranslationStates.current);
    const prev = next.get(speakerId);
    next.set(speakerId, {
      speakerId,
      speakerName: prev?.speakerName || speakerId,
      inputLanguage: prev?.inputLanguage || 'auto',
      outputLanguage: outputLanguage || '',
      originalProducerId,
      enabled: !!outputLanguage,
    });
    speakerTranslationStates.current = next;
  };

  const updateListenerTranslationPreferences = (
    value: {
      perSpeaker: Map<
        string,
        { speakerId: string; language: string | null; wantOriginal: boolean }
      >;
      globalLanguage: string | null;
    },
  ) => {
    listenerTranslationPreferences.current = value;
    setTranslationUiVersion((current) => current + 1);
  };

  const updateListenerTranslationOverrides = (
    value: Map<
      string,
      { speakerId: string; wantOriginal: boolean; preferredLanguage?: string }
    >,
  ) => {
    listenerTranslationOverrides.current = value;
  };

  const liveSubtitles = React.useMemo(() => {
    const now = Date.now();
    let next = new Map<string, LiveSubtitle>();

    for (const transcript of translationTranscripts.current) {
      if (!transcript?.speakerId) {
        continue;
      }

      const subtitleText = transcript.translatedText || transcript.originalText;
      const transcriptTimestamp = transcript.timestamp ?? now;

      if (!subtitleText || transcriptTimestamp < now - 12000) {
        continue;
      }

      next = updateLiveSubtitlesFromTranscript({
        currentSubtitles: next,
        transcript: {
          ...transcript,
          timestamp: transcriptTimestamp,
          language: transcript.language || transcript.targetLanguage || 'en',
          translatedText: transcript.translatedText || transcript.originalText,
        },
      });
    }

    return pruneExpiredSubtitles(next, now);
  }, [translationUiVersion]);

  const updateRecordingMediaOptions = (value: string) => {
    recordingMediaOptions.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingAudioOptions = (value: string) => {
    recordingAudioOptions.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingVideoOptions = (value: string) => {
    recordingVideoOptions.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingVideoType = (value: string) => {
    recordingVideoType.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingVideoOptimized = (value: boolean) => {
    recordingVideoOptimized.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingDisplayType = (value: 'media' | 'video' | 'all') => {
    recordingDisplayType.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingAddHLS = (value: boolean) => {
    recordingAddHLS.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingAddText = (value: boolean) => {
    recordingAddText.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingCustomText = (value: string) => {
    recordingCustomText.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingCustomTextPosition = (value: string) => {
    recordingCustomTextPosition.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingCustomTextColor = (value: string) => {
    setRecordingCustomTextColor(value);
    clearedToRecord.current = false;
  };

  const updateRecordingNameTags = (value: boolean) => {
    recordingNameTags.current = value;
    clearedToRecord.current = false;
  };

  const updateRecordingBackgroundColor = (value: string) => {
    setRecordingBackgroundColor(value);
    clearedToRecord.current = false;
  };

  const updateRecordingNameTagsColor = (value: string) => {
    setRecordingNameTagsColor(value);
    clearedToRecord.current = false;
  };

  const updateRecordingOrientationVideo = (value: string) => {
    recordingOrientationVideo.current = value;
    clearedToRecord.current = false;
  };

  const updateClearedToResume = (value: boolean) => {
    clearedToResume.current = value;
  };

  const updateClearedToRecord = (value: boolean) => {
    clearedToRecord.current = value;
  };

  const updateRecordState = (value: string) => {
    setRecordState(value);
  };

  const updateShowRecordButtons = (value: boolean) => {
    setShowRecordButtons(value);
  };

  const updateRecordingProgressTime = (value: string) => {
    setRecordingProgressTime(value);
  };

  const updateAudioSwitching = (value: boolean) => {
    setAudioSwitching(value);
  };

  const updateVideoSwitching = (value: boolean) => {
    setVideoSwitching(value);
  };

  const updateVideoAlreadyOn = (value: boolean) => {
    videoAlreadyOn.current = value;
    setVideoActive(value);
  };

  const updateAudioAlreadyOn = (value: boolean) => {
    audioAlreadyOn.current = value;
    setMicActive(value);
  };

  const updateComponentSizes = (sizes: ComponentSizes) => {
    const previous = componentSizes.current;
    if (
      previous.mainHeight === sizes.mainHeight &&
      previous.otherHeight === sizes.otherHeight &&
      previous.mainWidth === sizes.mainWidth &&
      previous.otherWidth === sizes.otherWidth
    ) {
      return;
    }

    componentSizes.current = sizes;
    setComponentSizesVersion((version) => version + 1);
  };

  const updateHasCameraPermission = (value: boolean) => {
    setHasCameraPermission(value);
  };

  const updateHasAudioPermission = (value: boolean) => {
    setHasAudioPermission(value);
  };

  const getTranslationSwitchParams = () => ({
    consumerTransports: consumerTransports.current,
    roomName: roomName.current,
    member: member.current,
    updateConsumerTransports,
    breakOutRoomStarted: breakOutRoomStarted.current,
    breakOutRoomEnded: breakOutRoomEnded.current,
    breakoutRooms: breakoutRooms.current,
    limitedBreakRoom: limitedBreakRoom.current,
    participants: participants.current,
    ref_participants: ref_participants.current,
    islevel: islevel.current,
    eventType: eventType.current,
    hostNewRoom: hostNewRoom.current,
    speakerTranslationStates: speakerTranslationStates.current,
  });

  const startConsumingTranslation = async (
    producerId: string,
    speakerId: string,
    language: string,
    originalProducerId?: string,
    nsock?: Socket,
  ) => {
    const consumeSocket = nsock || socket.current;
    if (!consumeSocket) return;

    if (originalProducerId) {
      await pauseOriginalProducer({
        originalProducerId,
        speakerId,
        parameters: getTranslationSwitchParams(),
      });
    }

    activeTranslationProducerIds.current.add(producerId);

    await signalNewConsumerTransport({
      remoteProducerId: producerId,
      islevel: islevel.current,
      nsock: consumeSocket,
      parameters: {
        ...getAllParams(),
        ...mediaSFUFunctions(),
        activeTranslationProducerIds: activeTranslationProducerIds.current,
      },
    });

    if (originalProducerId) {
      updateTranslationProducerMap((prev) => ({
        ...prev,
        [originalProducerId]: {
          ...(prev[originalProducerId] || {}),
          [language]: producerId,
        },
      }));
    }
  };

  const setListenerPreferenceForSpeaker = async (
    speakerId: string,
    language: string | null,
    wantOriginal: boolean = false,
  ) => {
    const normalizedLang = language?.toLowerCase() || null;
    const nextPreferences = {
      ...listenerTranslationPreferences.current,
      perSpeaker: new Map(listenerTranslationPreferences.current.perSpeaker).set(
        speakerId,
        {
          speakerId,
          language: normalizedLang,
          wantOriginal,
        },
      ),
    };

    updateListenerTranslationPreferences(nextPreferences);
    updateListenerTranslationOverrides(
      new Map(listenerTranslationOverrides.current).set(speakerId, {
        speakerId,
        wantOriginal,
        preferredLanguage: normalizedLang || undefined,
      }),
    );

    const speakerState = speakerTranslationStates.current.get(speakerId);
    if (speakerState?.originalProducerId) {
      const existingTranslations =
        translationProducerMap.current[speakerState.originalProducerId];

      if (existingTranslations) {
        for (const [existingLang, existingTranslationProducerId] of Object.entries(
          existingTranslations,
        )) {
          const shouldClose =
            wantOriginal
            || (!!normalizedLang
              && existingLang.toLowerCase() !== normalizedLang);

          if (!shouldClose) continue;

          const transportIndex = consumerTransports.current.findIndex(
            (transport) => transport.producerId === existingTranslationProducerId,
          );

          if (transportIndex === -1) continue;

          const transport = consumerTransports.current[transportIndex];

          if (transport.socket_ && transport.serverConsumerTransportId) {
            transport.socket_.emit(
              'consumer-close',
              { serverConsumerId: transport.serverConsumerTransportId },
              () => {},
            );
          }

          transport.consumer?.close();
          activeTranslationProducerIds.current.delete(existingTranslationProducerId);
          removeTranslationStream(existingTranslationProducerId);
          consumerTransports.current.splice(transportIndex, 1);
          updateConsumerTransports([...consumerTransports.current]);
        }
      }

      if (wantOriginal) {
        await resumeOriginalProducer({
          originalProducerId: speakerState.originalProducerId,
          speakerId,
          parameters: getTranslationSwitchParams(),
        });
      }
    }

    const targetSocket = socket.current;
    targetSocket?.emit?.(
      'translation:setListenerPreferences',
      {
        roomName: roomName.current,
        preferences: {
          perSpeaker: {
            [speakerId]: { language, wantOriginal },
          },
        },
      },
      (response: { success: boolean; error?: string }) => {
        if (!response?.success) {
          console.warn(
            `[Translation] Failed to sync listener preference: ${response?.error}`,
          );
        }
      },
    );
  };

  const setListenerGlobalPreference = async (language: string | null) => {
    const normalizedLang = language?.toLowerCase() || null;

    updateListenerTranslationPreferences({
      ...listenerTranslationPreferences.current,
      globalLanguage: normalizedLang,
    });

    for (const [speakerId, speakerState] of speakerTranslationStates.current) {
      const perSpeakerPref =
        listenerTranslationPreferences.current.perSpeaker?.get(speakerId);
      if (perSpeakerPref) continue;

      if (!speakerState?.originalProducerId) continue;

      const existingTranslations =
        translationProducerMap.current[speakerState.originalProducerId];
      if (!existingTranslations) continue;

      for (const [existingLang, existingTranslationProducerId] of Object.entries(
        existingTranslations,
      )) {
        const shouldClose =
          !!normalizedLang && existingLang.toLowerCase() !== normalizedLang;
        if (!shouldClose) continue;

        const transportIndex = consumerTransports.current.findIndex(
          (transport) => transport.producerId === existingTranslationProducerId,
        );

        if (transportIndex === -1) continue;

        const transport = consumerTransports.current[transportIndex];

        if (transport.socket_ && transport.serverConsumerTransportId) {
          transport.socket_.emit(
            'consumer-close',
            { serverConsumerId: transport.serverConsumerTransportId },
            () => {},
          );
        }

        transport.consumer?.close();
        activeTranslationProducerIds.current.delete(existingTranslationProducerId);
        removeTranslationStream(existingTranslationProducerId);
        consumerTransports.current.splice(transportIndex, 1);
        updateConsumerTransports([...consumerTransports.current]);
      }
    }

    const targetSocket = socket.current;
    targetSocket?.emit?.(
      'translation:setListenerPreferences',
      {
        roomName: roomName.current,
        preferences: {
          global: language,
        },
      },
      (response: { success: boolean; error?: string }) => {
        if (!response?.success) {
          console.warn(
            `[Translation] Failed to sync global preference: ${response?.error}`,
          );
        }
      },
    );
  };

  const clearListenerPreferenceForSpeaker = async (speakerId: string) => {
    const nextPerSpeaker = new Map(listenerTranslationPreferences.current.perSpeaker);
    nextPerSpeaker.delete(speakerId);
    updateListenerTranslationPreferences({
      ...listenerTranslationPreferences.current,
      perSpeaker: nextPerSpeaker,
    });

    const nextOverrides = new Map(listenerTranslationOverrides.current);
    nextOverrides.delete(speakerId);
    updateListenerTranslationOverrides(nextOverrides);

    const targetSocket = socket.current;
    targetSocket?.emit?.('translation:setListenerPreferences', {
      roomName: roomName.current,
      preferences: {
        perSpeaker: { [speakerId]: null },
      },
    });
  };

  const setListenerOverrideToOriginal = (speakerId: string) => {
    updateListenerTranslationOverrides(
      new Map(listenerTranslationOverrides.current).set(speakerId, {
        speakerId,
        wantOriginal: true,
        preferredLanguage: undefined,
      }),
    );
  };

  const setListenerOverrideLanguage = (
    speakerId: string,
    preferredLanguage: string,
  ) => {
    updateListenerTranslationOverrides(
      new Map(listenerTranslationOverrides.current).set(speakerId, {
        speakerId,
        wantOriginal: false,
        preferredLanguage,
      }),
    );
  };

  const clearListenerOverride = (speakerId: string) => {
    const nextOverrides = new Map(listenerTranslationOverrides.current);
    nextOverrides.delete(speakerId);
    updateListenerTranslationOverrides(nextOverrides);
  };

  const requestPermissionCamera = async () => {
    const permission =
      Platform.OS === 'ios'
        ? PERMISSIONS.IOS.CAMERA
        : PERMISSIONS.ANDROID.CAMERA;

    const cameraStatus = await request(permission);

    if (cameraStatus === RESULTS.GRANTED) {
      setHasCameraPermission(true);
    }

    return cameraStatus;
  };

  const requestPermissionAudio = async () => {
    const permission =
      Platform.OS === 'ios'
        ? PERMISSIONS.IOS.MICROPHONE
        : PERMISSIONS.ANDROID.RECORD_AUDIO;

    const audioStatus = await request(permission);

    if (audioStatus === RESULTS.GRANTED) {
      setHasAudioPermission(true);
    }

    return audioStatus;
  };

  const updateTransportCreated = (value: boolean) => {
    transportCreated.current = value;
  };

  const updateLocalTransportCreated = (value: boolean) => {
    localTransportCreated.current = value;
  };

  const updateTransportCreatedVideo = (value: boolean) => {
    transportCreatedVideo.current = value;
  };

  const updateTransportCreatedAudio = (value: boolean) => {
    transportCreatedAudio.current = value;
  };

  const updateTransportCreatedScreen = (value: boolean) => {
    transportCreatedScreen.current = value;
  };

  const updateProducerTransport = (value: Transport | null) => {
    producerTransport.current = value;
    closeIfGone();
  };

  const updateLocalProducerTransport = (value: Transport | null) => {
    localProducerTransport.current = value;
    closeIfGone();
  };

  const updateVideoProducer = (value: Producer | null) => {
    videoProducer.current = value;
  };

  const updateLocalVideoProducer = (value: Producer | null) => {
    localVideoProducer.current = value;
  };

  const updateParams = (value: ProducerOptions) => {
    params.current = value;
  };

  const updateVideoParams = (value: ProducerOptions) => {
    videoParams.current = value;
  };

  const updateAudioParams = (value: ProducerOptions) => {
    audioParams.current = value;
  };

  const updateAudioProducer = (value: Producer | null) => {
    audioProducer.current = value;
  };

  const updateAudioLevel = (value: number) => {
    audioLevel.current = value;
  };

  const updateLocalAudioProducer = (value: Producer | null) => {
    localAudioProducer.current = value;
  };

  const updateConsumerTransports = (value: TransportType[]) => {
    consumerTransports.current = value;
    closeIfGone();
    notifyMediaChanged('consumers');
  };

  const updateConsumingTransports = (value: string[]) => {
    consumingTransports.current = value;
  };

  const updatePolls = (value: Poll[]) => {
    polls.current = value;
    setPollUiVersion((previous) => previous + 1);
  };

  const updatePoll = (value: Poll | null) => {
    poll.current = value;
    setPollUiVersion((previous) => previous + 1);
  };

  const updateIsPollModalVisible = (value: boolean) => {
    setIsPollModalVisible(value);
  };

  // Update functions
  const updateCustomImage = (value: string) => {
    customImage.current = value;
  };

  const updateSelectedImage = (value: string) => {
    selectedImage.current = value;
  };

  const updateSegmentVideo = (value: MediaStreamType | null) => {
    segmentVideo.current = value;
  };

  const updateSelfieSegmentation = (value: SelfieSegmentation | null) => {
    selfieSegmentation.current = value;
  };

  const updatePauseSegmentation = (value: boolean) => {
    pauseSegmentation.current = value;
  };

  const updateProcessedStream = (value: MediaStreamType | null) => {
    processedStream.current = value;
  };

  const updateKeepBackground = (value: boolean) => {
    keepBackground.current = value;
  };

  const updateBackgroundHasChanged = (value: boolean) => {
    backgroundHasChanged.current = value;
  };

  const updateVirtualStream = (value: MediaStreamType | null) => {
    virtualStream.current = value;
    closeIfGone();
  };

  const updateMainCanvas = (value: HTMLCanvasElement | null) => {
    mainCanvas.current = value;
  };

  const updatePrevKeepBackground = (value: boolean) => {
    prevKeepBackground.current = value;
  };

  const updateAppliedBackground = (value: boolean) => {
    appliedBackground.current = value;
  };

  const updateIsBackgroundModalVisible = (value: boolean) => {
    setIsBackgroundModalVisible(value);
  };

  const updateIsTranslationSettingsModalVisible = (value: boolean) => {
    setIsTranslationSettingsModalVisible(value);
  };

  const updateAutoClickBackground = (value: boolean) => {
    autoClickBackground.current = value;
  };

  const updateBreakoutRooms = (value: BreakoutParticipant[][]) => {
    breakoutRooms.current = value;
  };

  const updateCurrentRoomIndex = (value: number) => {
    currentRoomIndex.current = value;
  };

  const updateCanStartBreakout = (value: boolean) => {
    canStartBreakout.current = value;
  };

  const updateBreakOutRoomStarted = (value: boolean) => {
    breakOutRoomStarted.current = value;
  };

  const updateBreakOutRoomEnded = (value: boolean) => {
    breakOutRoomEnded.current = value;
  };

  const updateHostNewRoom = (value: number) => {
    hostNewRoom.current = value;
  };

  const updateLimitedBreakRoom = (value: BreakoutParticipant[]) => {
    limitedBreakRoom.current = value;
  };

  const updateMainRoomsLength = (value: number) => {
    mainRoomsLength.current = value;
  };

  const updateMemberRoom = (value: number) => {
    memberRoom.current = value;
  };

  const updateIsBreakoutRoomsModalVisible = (value: boolean) => {
    setIsBreakoutRoomsModalVisible(value);
  };

  const updateWhiteboardUsers = (value: WhiteboardUser[]) => {
    whiteboardUsers.current = value;
  };

  const updateCurrentWhiteboardIndex = (value: number | null) => {
    currentWhiteboardIndex.current = value;
  };

  const updateCanStartWhiteboard = (value: boolean) => {
    canStartWhiteboard.current = value;
  };

  const updateWhiteboardStarted = (value: boolean) => {
    whiteboardStarted.current = value;
    setWhiteboardActive(value && !whiteboardEnded.current);
  };

  const updateWhiteboardEnded = (value: boolean) => {
    whiteboardEnded.current = value;
    setWhiteboardActive(whiteboardStarted.current && !value);
  };

  const updateWhiteboardLimit = (value: number) => {
    whiteboardLimit.current = value;
  };

  const updateIsWhiteboardModalVisible = (value: boolean) => {
    setIsWhiteboardModalVisible(value);
  };

  const updateIsConfigureWhiteboardModalVisible = (value: boolean) => {
    setIsConfigureWhiteboardModalVisible(value);
  };

  const updateShapes = (value: Shape[]) => {
    shapes.current = value;
  };

  const updateUseImageBackground = (value: boolean) => {
    useImageBackground.current = value;
  };

  const updateRedoStack = (value: Shape[]) => {
    redoStack.current = value;
  };

  const updateUndoStack = (value: string[]) => {
    undoStack.current = value;
  };

  const updateCanvasStream = (value: MediaStreamType | null) => {
    canvasStream.current = value;
  };

  const updateCanvasWhiteboard = (value: HTMLCanvasElement | null) => {
    canvasWhiteboard.current = value;
  };

  const updateCanvasScreenboard = (value: HTMLCanvasElement | null) => {
    canvasScreenboard.current = value;
  };

  const updateProcessedScreenStream = (value: MediaStreamType | null) => {
    processedScreenStream.current = value;
  };

  const updateAnnotateScreenStream = (value: boolean) => {
    annotateScreenStream.current = value;
  };

  const updateMainScreenCanvas = (value: HTMLCanvasElement | null) => {
    mainScreenCanvas.current = value;
  };

  const updateIsScreenboardModalVisible = (value: boolean) => {
    setIsScreenboardModalVisible(value);
  };

  function checkOrientation() {
    // Check the device orientation through the SDK orientation adapter.
    const isPortrait = windowWidth <= windowHeight;

    return isPortrait ? 'portrait' : 'landscape';
  }

  /** Publish after the current React render, coalesced to the latest bag. */
  const pendingSourceParameters = useRef<{ [key: string]: any } | null>(null);
  const sourcePublishHandle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const publishSourceParameters = (bag: { [key: string]: any }) => {
    if (!updateSourceParameters || gone.current) return;
    pendingSourceParameters.current = bag;
    if (sourcePublishHandle.current !== null) return;
    sourcePublishHandle.current = setTimeout(() => {
      sourcePublishHandle.current = null;
      const next = pendingSourceParameters.current;
      pendingSourceParameters.current = null;
      if (!next || !updateSourceParameters) return;
      try {
        updateSourceParameters(next);
      } catch {
        // A consumer observer must never break the room.
      }
    }, 0);
  };

  useEffect(() => () => {
    if (sourcePublishHandle.current !== null) {
      clearTimeout(sourcePublishHandle.current);
      sourcePublishHandle.current = null;
    }
    pendingSourceParameters.current = null;
  }, []);

  // The externally rendered standard tree is a sibling of this engine. After
  // an engine-owned modal/sidebar transition commits, publish a fresh render
  // closure so that sibling can paint the same lifecycle state.
  useEffect(() => {
    if (returnUI || sourceParameters === null || !updateSourceParameters) return;
    publishSourceParameters({ ...getAllParams(), ...mediaSFUFunctions() });
    // Only UI-lifecycle transitions publish here. Depending on generated bag
    // identities would create a render/publication feedback loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnUI, renderUIExternally, activeSidebarContent,
    isMenuModalVisible, isRecordingModalVisible, isSettingsModalVisible,
    isRequestsModalVisible, isWaitingModalVisible, isCoHostModalVisible,
    isMediaSettingsModalVisible, isDisplaySettingsModalVisible,
    isParticipantsModalVisible, isMessagesModalVisible,
    isPanelistsModalVisible, isPermissionsModalVisible,
    isConfirmExitModalVisible, isConfirmHereModalVisible,
    isLoadingModalVisible, isShareEventModalVisible, isPollModalVisible,
    isBackgroundModalVisible, isTranslationSettingsModalVisible,
    isBreakoutRoomsModalVisible, isWhiteboardModalVisible,
    isConfigureWhiteboardModalVisible, isScreenboardModalVisible]);

  const getUpdatedAllParams = () => {
    // Get all the params for the room as well as the update functions for them and Media SFU functions and return them
    try {
      if (sourceParameters !== null) {
        sourceParameters = {
          ...getAllParams(),
          ...mediaSFUFunctions(),
        };
        if (updateSourceParameters) {
          publishSourceParameters(sourceParameters);
        }
      }
    } catch {
      // Do nothing
    }

    return {
      ...getAllParams(),
      ...mediaSFUFunctions(),
    };
  };

  // A retained pure reader must cross publication boundaries without freezing
  // React state from the render that created the published parameter bag.
  const currentParamsReaderRef = useRef<() => any>(() => ({}));
  currentParamsReaderRef.current = () => ({
    ...getAllParams(),
    ...mediaSFUFunctions(),
  });
  const getCurrentParams = React.useCallback(
    () => currentParamsReaderRef.current(),
    [],
  );

  const mediaSFUFunctions = () => {
    // Media SFU functions

    return {
      // Renderer-only entry point consumed by ModernMediasfuGenericHead. It
      // closes over this engine and therefore cannot create another socket,
      // transport, media producer, or state store.
      renderModernMediasfuUI: () => renderModernMediasfuUI(true),
      updateMiniCardsGrid,
      mixStreams,
      dispStreams,
      stopShareScreen,
      checkScreenShare,
      startShareScreen: startShareScreenFn,
      screenCapture: uiOverrides?.screenCapture,
      requestScreenShare,
      reorderStreams,
      prepopulateUserMedia,
      getVideos,
      rePort,
      trigger,
      consumerResume: consumerResumeFn,
      connectSendTransport,
      connectSendTransportAudio,
      connectSendTransportVideo,
      connectSendTransportScreen,
      processConsumerTransports,
      resumePauseStreams,
      readjust,
      checkGrid,
      getEstimate,
      calculateRowsAndColumns,
      addVideosGrid: addVideosGridFn,
      onScreenChanges,
      sleep,
      changeVids,
      compareActiveNames,
      compareScreenStates,
      createSendTransport,
      resumeSendTransportAudio,
      receiveAllPipedTransports,
      disconnectSendTransportVideo,
      disconnectSendTransportAudio,
      disconnectSendTransportScreen,
      getPipedProducersAlt,
      signalNewConsumerTransport,
      connectRecvTransport,
      reUpdateInter,
      updateParticipantAudioDecibels,
      closeAndResize,
      autoAdjust,
      switchUserVideoAlt,
      switchUserVideo,
      switchUserAudio,
      getDomains,
      formatNumber,
      connectIps,
      connectLocalIps,
      createDeviceClient,

      handleCreatePoll,
      handleEndPoll,
      handleVotePoll,

      captureCanvasStream,
      resumePauseAudioStreams,
      processConsumerTransportsAudio,

      checkPermission,
      streamSuccessVideo,
      streamSuccessAudio,
      streamSuccessScreen,
      streamSuccessAudioSwitch,
      clickVideo,
      clickAudio,
      clickScreenShare,
      switchVideoAlt,
      requestPermissionCamera,
      requestPermissionAudio,
      updateIsDarkMode,

      getMediaDevicesList,
      getParticipantMedia,
      getCurrentParams,
    };
  };

  const getAllParams = () => {
    //get all the params for the room as well as the update functions for them and return them

    return {
      localUIMode: localUIMode.current, // Local UI mode
      isDarkModeValue: isDarkMode,
      updateIsDarkMode,

      //Room Details
      roomName: roomName.current,
      member: member.current,
      adminPasscode: adminPasscode.current,
      youAreCoHost: youAreCoHost.current,
      youAreHost: youAreHost.current,
      islevel: islevel.current,
      confirmedToRecord: confirmedToRecord.current,
      meetingDisplayType: meetingDisplayType.current,
      meetingVideoOptimized: meetingVideoOptimized.current,
      eventType: eventType.current,
      participants: participants.current,
      filteredParticipants: filteredParticipants.current,
      participantsCounter: participantsCounter.current,
      participantsFilter: participantsFilter.current,

      //more room details - media
      consume_sockets: consume_sockets.current,
      rtpCapabilities: rtpCapabilities.current,
      roomRecvIPs: roomRecvIPs.current,
      meetingRoomParams: meetingRoomParams.current,
      itemPageLimit: itemPageLimit.current,
      audioOnlyRoom: audioOnlyRoom.current,
      addForBasic: addForBasic.current,
      screenPageLimit: screenPageLimit.current,
      shareScreenStarted: shareScreenStarted.current,
      shared: shared.current,
      targetOrientation: targetOrientation.current,
      targetResolution: targetResolution.current,
      targetResolutionHost: targetResolutionHost.current,
      vidCons: vidCons.current,
      frameRate: frameRate.current,
      hParams: hParams.current,
      vParams: vParams.current,
      screenParams: screenParams.current,
      aParams: aParams.current,

      //more room details - recording
      recordingAudioPausesLimit: recordingAudioPausesLimit.current,
      recordingAudioPausesCount: recordingAudioPausesCount.current,
      recordingAudioSupport: recordingAudioSupport.current,
      recordingAudioPeopleLimit: recordingAudioPeopleLimit.current,
      recordingAudioParticipantsTimeLimit:
        recordingAudioParticipantsTimeLimit.current,
      recordingVideoPausesCount: recordingVideoPausesCount.current,
      recordingVideoPausesLimit: recordingVideoPausesLimit.current,
      recordingVideoSupport: recordingVideoSupport.current,
      recordingVideoPeopleLimit: recordingVideoPeopleLimit.current,
      recordingVideoParticipantsTimeLimit:
        recordingVideoParticipantsTimeLimit.current,
      recordingAllParticipantsSupport: recordingAllParticipantsSupport.current,
      recordingVideoParticipantsSupport:
        recordingVideoParticipantsSupport.current,
      recordingAllParticipantsFullRoomSupport:
        recordingAllParticipantsFullRoomSupport.current,
      recordingVideoParticipantsFullRoomSupport:
        recordingVideoParticipantsFullRoomSupport.current,
      recordingPreferredOrientation: recordingPreferredOrientation.current,
      recordingSupportForOtherOrientation:
        recordingSupportForOtherOrientation.current,
      recordingMultiFormatsSupport: recordingMultiFormatsSupport.current,
      screenAudioProducer: screenAudioProducer.current,
      supportsScreenAudio: supportsScreenAudio.current,
      screenAudioEnabled: screenAudioEnabled.current,
      screenAudioMode: screenAudioMode.current,

      userRecordingParams: userRecordingParams.current,
      canRecord: canRecord.current,
      startReport: startReport.current,
      endReport: endReport.current,
      recordStartTime: recordStartTime.current,
      recordElapsedTime: recordElapsedTime.current,
      isTimerRunning: isTimerRunning.current,
      canPauseResume: canPauseResume.current,
      recordChangeSeconds: recordChangeSeconds.current,
      pauseLimit: pauseLimit.current,
      pauseRecordCount: pauseRecordCount.current,
      canLaunchRecord: canLaunchRecord.current,
      stopLaunchRecord: stopLaunchRecord.current,

      participantsAll: participantsAll.current,

      firstAll: firstAll.current,
      updateMainWindow: updateMainWindow.current,
      first_round: first_round.current,
      landScaped: landScaped.current,
      lock_screen: lock_screen.current,
      screenId: screenId.current,
      allVideoStreams: allVideoStreams.current,
      newLimitedStreams: newLimitedStreams.current,
      newLimitedStreamsIDs: newLimitedStreamsIDs.current,
      activeSounds: activeSounds.current,
      screenShareIDStream: screenShareIDStream.current,
      screenShareNameStream: screenShareNameStream.current,
      adminIDStream: adminIDStream.current,
      adminNameStream: adminNameStream.current,
      youYouStream: youYouStream.current,
      youYouStreamIDs: youYouStreamIDs.current,
      localStream: localStream.current,
      recordStarted: recordStarted.current,
      recordResumed: recordResumed.current,
      recordPaused: recordPaused.current,
      recordStopped: recordStopped.current,
      adminRestrictSetting: adminRestrictSetting.current,
      videoRequestState: videoRequestState.current,
      videoRequestTime: videoRequestTime.current,
      videoAction: videoAction.current,
      localStreamVideo: localStreamVideo.current,
      userDefaultVideoInputDevice: userDefaultVideoInputDevice.current,
      currentFacingMode: currentFacingMode.current,
      prevFacingMode: prevFacingMode.current,
      defVideoID: defVideoID.current,
      allowed: allowed.current,
      dispActiveNames: dispActiveNames.current,
      p_dispActiveNames: p_dispActiveNames.current,
      activeNames: activeNames.current,
      prevActiveNames: prevActiveNames.current,
      p_activeNames: p_activeNames.current,
      membersReceived: membersReceived.current,
      deferScreenReceived: deferScreenReceived.current,
      hostFirstSwitch: hostFirstSwitch.current,
      micAction: micAction.current,
      screenAction: screenAction.current,
      chatAction: chatAction.current,
      audioRequestState: audioRequestState.current,
      screenRequestState: screenRequestState.current,
      chatRequestState: chatRequestState.current,
      audioRequestTime: audioRequestTime.current,
      screenRequestTime: screenRequestTime.current,
      chatRequestTime: chatRequestTime.current,
      updateRequestIntervalSeconds: updateRequestIntervalSeconds.current,
      oldSoundIds: oldSoundIds.current,
      hostLabel: hostLabel.current,
      mainScreenFilled: mainScreenFilled.current,
      localStreamScreen: localStreamScreen.current,
      screenAlreadyOn: screenAlreadyOn,
      chatAlreadyOn: chatAlreadyOn,
      redirectURL: redirectURL.current,
      oldAllStreams: oldAllStreams.current,
      adminVidID: adminVidID.current,
      streamNames: streamNames.current,
      non_alVideoStreams: non_alVideoStreams.current,
      sortAudioLoudness: sortAudioLoudness.current,
      audioDecibels: audioDecibels.current,
      mixed_alVideoStreams: mixed_alVideoStreams.current,
      non_alVideoStreams_muted: non_alVideoStreams_muted.current,
      paginatedStreams: paginatedStreams.current,
      localStreamAudio: localStreamAudio.current,
      defAudioID: defAudioID.current,
      userDefaultAudioInputDevice: userDefaultAudioInputDevice.current,
      userDefaultAudioOutputDevice: userDefaultAudioOutputDevice.current,
      prevAudioInputDevice: prevAudioInputDevice.current,
      prevVideoInputDevice: prevVideoInputDevice.current,
      audioPaused: audioPaused.current,
      mainScreenPerson: mainScreenPerson.current,
      adminOnMainScreen: adminOnMainScreen.current,
      screenStates: screenStates.current,
      prevScreenStates: prevScreenStates.current,
      updateDateState: updateDateState.current,
      lastUpdate: lastUpdate.current,
      nForReadjustRecord: nForReadjustRecord.current,
      fixedPageLimit: fixedPageLimit.current,
      removeAltGrid: removeAltGrid.current,
      nForReadjust: nForReadjust.current,
      lastReorderTime: lastReorderTime.current,
      reorderInterval: reorderInterval.current,
      fastReorderInterval: fastReorderInterval.current,
      audStreamNames: audStreamNames.current,
      currentUserPage: currentUserPage.current,
      mainHeightWidth: mainHeightWidth,
      prevMainHeightWidth: prevMainHeightWidth.current,
      prevDoPaginate: prevDoPaginate.current,
      doPaginate: doPaginate.current,
      shareEnded: shareEnded.current,
      lStreams: lStreams.current,
      chatRefStreams: chatRefStreams.current,
      controlHeight: controlHeight,
      isWideScreen: isWideScreen.current,
      isMediumScreen: isMediumScreen.current,
      isSmallScreen: isSmallScreen.current,
      addGrid: addGrid.current,
      addAltGrid: addAltGrid.current,
      gridRows: gridRows,
      gridCols: gridCols,
      altGridRows: altGridRows,
      altGridCols: altGridCols,
      numberPages: numberPages,
      currentStreams: currentStreams,
      showMiniView: showMiniView,
      nStream: nStream.current,
      defer_receive: defer_receive.current,
      allAudioStreams: allAudioStreams.current,
      screenProducer: screenProducer.current,
      remoteScreenStream: remoteScreenStream.current,
      gotAllVids: gotAllVids.current,
      paginationHeightWidth: paginationHeightWidth.current,
      paginationDirection: paginationDirection.current,
      gridSizes: gridSizes.current,
      screenForceFullDisplay: screenForceFullDisplay.current,
      mainGridStream: mainGridStream.current,
      otherGridStreams: otherGridStreams,
      audioOnlyStreams: audioOnlyStreams.current,
      videoInputs: videoInputs,
      audioInputs: audioInputs,
      meetingProgressTime: meetingProgressTime,
      meetingElapsedTime: meetingElapsedTime.current,

      ref_participants: ref_participants.current,

      messages: messages.current,
      startDirectMessage: startDirectMessage.current,
      directMessageDetails: directMessageDetails.current,
      coHost: coHost.current,
      coHostResponsibility: coHostResponsibility.current,

      //event settings
      audioSetting: audioSetting.current,
      videoSetting: videoSetting.current,
      screenshareSetting: screenshareSetting.current,
      chatSetting: chatSetting.current,

      //display settings
      autoWave: autoWave.current,
      forceFullDisplay: forceFullDisplay.current,
      prevForceFullDisplay: prevForceFullDisplay.current,
      prevMeetingDisplayType: prevMeetingDisplayType.current,

      //waiting room
      waitingRoomFilter: waitingRoomFilter.current,
      waitingRoomList: waitingRoomList.current,
      waitingRoomCounter: waitingRoomCounter.current,
      filteredWaitingRoomList: filteredWaitingRoomList.current,

      //Requests
      requestFilter: requestFilter.current,
      requestList: requestList.current,
      requestCounter: requestCounter.current,
      filteredRequestList: filteredRequestList.current,

      //total requests and waiting room
      totalReqWait: totalReqWait.current,

      //alerts
      alertVisible: alertVisible,
      alertMessage: alertMessage,
      alertType: alertType,
      alertDuration: alertDuration,

      //Progress Timer
      progressTimerVisible: progressTimerVisible,
      progressTimerValue: progressTimerValue,

      //Menu modals
      isMenuModalVisible: isMenuModalVisible,
      isRecordingModalVisible: isRecordingModalVisible,
      isSettingsModalVisible: isSettingsModalVisible,
      isRequestsModalVisible: isRequestsModalVisible,
      isWaitingModalVisible: isWaitingModalVisible,
      isCoHostModalVisible: isCoHostModalVisible,
      isMediaSettingsModalVisible: isMediaSettingsModalVisible,
      isDisplaySettingsModalVisible: isDisplaySettingsModalVisible,

      //Other Modals
      isParticipantsModalVisible: isParticipantsModalVisible,
      isMessagesModalVisible: isMessagesModalVisible,
      isPanelistsModalVisible: isPanelistsModalVisible,
      isPermissionsModalVisible: isPermissionsModalVisible,
      isConfirmExitModalVisible: isConfirmExitModalVisible,
      isConfirmHereModalVisible: isConfirmHereModalVisible,
      isLoadingModalVisible: isLoadingModalVisible,

      panelists: panelists.current,
      panelistsFocused: panelistsFocused.current,
      muteOthersMic: muteOthersMic.current,
      muteOthersCamera: muteOthersCamera.current,
      permissionConfig: permissionConfig.current,

      //translation
      translationConfig: translationConfig.current,
      translationSupported: translationSupported.current,
      mySpokenLanguage: mySpokenLanguage.current,
      mySpokenLanguageEnabled: mySpokenLanguageEnabled.current,
      listenPreferences: listenPreferences.current,
      translationProducerMap: translationProducerMap.current,
      activeTranslationProducerIds: activeTranslationProducerIds.current,
      translationSubscriptions: new Map(
        Array.from(listenPreferences.current.entries()).map(
          ([speakerId, language]) => [
            `${speakerId}_${language}`,
            { speakerId, language },
          ],
        ),
      ),
        translationStreams,
      addTranslationStream,
      removeTranslationStream,
      startConsumingTranslation,
        listenerTranslationPreferences: listenerTranslationPreferences.current,
        listenerTranslationOverrides: listenerTranslationOverrides.current,
      availableTranslationChannels: availableTranslationChannels.current,
      participantTranslationStates: participantTranslationStates.current,
      translationTranscripts: translationTranscripts.current,
      showSubtitlesOnCards: showSubtitlesOnCards.current,
      speakerTranslationStates: speakerTranslationStates.current,

      //recording Options
      recordingMediaOptions: recordingMediaOptions.current,
      recordingAudioOptions: recordingAudioOptions.current,
      recordingVideoOptions: recordingVideoOptions.current,
      recordingVideoType: recordingVideoType.current,
      recordingVideoOptimized: recordingVideoOptimized.current,
      recordingDisplayType: recordingDisplayType.current,
      recordingAddHLS: recordingAddHLS.current,
      recordingAddText: recordingAddText.current,
      recordingCustomText: recordingCustomText.current,
      recordingCustomTextPosition: recordingCustomTextPosition.current,
      recordingCustomTextColor: recordingCustomTextColor,
      recordingNameTags: recordingNameTags.current,
      recordingBackgroundColor: recordingBackgroundColor,
      recordingNameTagsColor: recordingNameTagsColor,
      recordingOrientationVideo: recordingOrientationVideo.current,
      clearedToResume: clearedToResume.current,
      clearedToRecord: clearedToRecord.current,
      recordState: recordState,
      showRecordButtons: showRecordButtons,
      recordingProgressTime: recordingProgressTime,
      audioSwitching: audioSwitching,
      videoSwitching: videoSwitching,

      //media states
      videoAlreadyOn: videoAlreadyOn.current,
      audioAlreadyOn: audioAlreadyOn.current,
      componentSizes: componentSizes.current,

      //permissions
      hasCameraPermission: hasCameraPermission,
      hasAudioPermission: hasAudioPermission,

      //transports
      transportCreated: transportCreated.current,
      localTransportCreated: localTransportCreated.current,
      transportCreatedVideo: transportCreatedVideo.current,
      transportCreatedAudio: transportCreatedAudio.current,
      transportCreatedScreen: transportCreatedScreen.current,
      producerTransport: producerTransport.current,
      localProducerTransport: localProducerTransport.current,
      videoProducer: videoProducer.current,
      localVideoProducer: localVideoProducer.current,
      params: params.current,
      videoParams: videoParams.current,
      audioParams: audioParams.current,
      audioProducer: audioProducer.current,
      audioLevel: audioLevel.current,
      localAudioProducer: localAudioProducer.current,
      consumerTransports: consumerTransports.current,
      consumingTransports: consumingTransports.current,

      //polls
      polls: polls.current,
      poll: poll.current,
      isPollModalVisible: isPollModalVisible,

      //background
      customImage: customImage.current,
      selectedImage: selectedImage.current,
      segmentVideo: segmentVideo.current,
      selfieSegmentation: selfieSegmentation.current,
      pauseSegmentation: pauseSegmentation.current,
      processedStream: processedStream.current,
      keepBackground: keepBackground.current,
      backgroundHasChanged: backgroundHasChanged.current,
      virtualStream: virtualStream.current,
      mainCanvas: mainCanvas.current,
      prevKeepBackground: prevKeepBackground.current,
      appliedBackground: appliedBackground.current,
      isBackgroundModalVisible: isBackgroundModalVisible,
      autoClickBackground: autoClickBackground.current,

      //breakout rooms
      breakoutRooms: breakoutRooms.current,
      currentRoomIndex: currentRoomIndex.current,
      canStartBreakout: canStartBreakout.current,
      breakOutRoomStarted: breakOutRoomStarted.current,
      breakOutRoomEnded: breakOutRoomEnded.current,
      hostNewRoom: hostNewRoom.current,
      limitedBreakRoom: limitedBreakRoom.current,
      mainRoomsLength: mainRoomsLength.current,
      memberRoom: memberRoom.current,
      isBreakoutRoomsModalVisible: isBreakoutRoomsModalVisible,

      //whiteboard
      whiteboardUsers: whiteboardUsers.current,
      currentWhiteboardIndex: currentWhiteboardIndex.current,
      canStartWhiteboard: canStartWhiteboard.current,
      whiteboardStarted: whiteboardStarted.current,
      whiteboardEnded: whiteboardEnded.current,
      whiteboardLimit: whiteboardLimit.current,
      isWhiteboardModalVisible: isWhiteboardModalVisible,
      isConfigureWhiteboardModalVisible: isConfigureWhiteboardModalVisible,
      shapes: shapes.current,
      useImageBackground: useImageBackground.current,
      redoStack: redoStack.current,
      undoStack: undoStack.current,
      canvasStream: canvasStream.current,
      canvasWhiteboard: canvasWhiteboard.current,

      //screenboard
      canvasScreenboard: canvasScreenboard.current,
      processedScreenStream: processedScreenStream.current,
      annotateScreenStream: annotateScreenStream.current,
      mainScreenCanvas: mainScreenCanvas.current,
      isScreenboardModalVisible: isScreenboardModalVisible,

      validated: validated,

      device: device.current,
      socket: socket.current,
      localSocket: localSocket.current!,
      checkMediaPermission: false,
      onWeb: Platform.OS === 'web',

      //React Native Only
      mediaDevices: mediaDevices,
      MediaStreamTrack: MediaStreamTrack,
      MediaStream: NativeMediaStream,

      //update functions
      //Room Details
      updateRoomName,
      updateMember,
      updateAdminPasscode,
      updateYouAreCoHost,
      updateYouAreHost,
      updateIslevel,
      updateCoHost,
      updateCoHostResponsibility,
      updateConfirmedToRecord,
      updateMeetingDisplayType,
      updateMeetingVideoOptimized,
      updateEventType,
      updateParticipants,
      updateParticipantsCounter,
      updateParticipantsFilter,

      //more room details - media
      updateConsume_sockets,
      updateRtpCapabilities,
      updateRoomRecvIPs,
      updateMeetingRoomParams,
      updateItemPageLimit,
      updateAudioOnlyRoom,
      updateAddForBasic,
      updateScreenPageLimit,
      updateShareScreenStarted,
      updateShared,
      updateTargetOrientation,
      updateTargetResolution,
      updateTargetResolutionHost,
      updateVidCons,
      updateFrameRate,
      updateHParams,
      updateVParams,
      updateScreenParams,
      updateAParams,

      //more room details - recording
      updateRecordingAudioPausesLimit,
      updateRecordingAudioPausesCount,
      updateRecordingAudioSupport,
      updateRecordingAudioPeopleLimit,
      updateRecordingAudioParticipantsTimeLimit,
      updateRecordingVideoPausesCount,
      updateRecordingVideoPausesLimit,
      updateRecordingVideoSupport,
      updateRecordingVideoPeopleLimit,
      updateRecordingVideoParticipantsTimeLimit,
      updateRecordingAllParticipantsSupport,
      updateRecordingVideoParticipantsSupport,
      updateRecordingAllParticipantsFullRoomSupport,
      updateRecordingVideoParticipantsFullRoomSupport,
      updateRecordingPreferredOrientation,
      updateRecordingSupportForOtherOrientation,
      updateRecordingMultiFormatsSupport,
      updateScreenAudioProducer,
      updateSupportsScreenAudio,
      updateScreenAudioEnabled,
      updateScreenAudioMode,

      updateUserRecordingParams,
      updateCanRecord,
      updateStartReport,
      updateEndReport,
      updateRecordTimerInterval,
      updateRecordStartTime,
      updateRecordElapsedTime,
      updateIsTimerRunning,
      updateCanPauseResume,
      updateRecordChangeSeconds,
      updatePauseLimit,
      updatePauseRecordCount,
      updateCanLaunchRecord,
      updateStopLaunchRecord,

      updateParticipantsAll,

      updateFirstAll,
      updateUpdateMainWindow,
      updateFirst_round,
      updateLandScaped,
      updateLock_screen,
      updateScreenId,
      updateAllVideoStreams,
      updateNewLimitedStreams,
      updateNewLimitedStreamsIDs,
      updateActiveSounds,
      updateScreenShareIDStream,
      updateScreenShareNameStream,
      updateAdminIDStream,
      updateAdminNameStream,
      updateYouYouStream,
      updateYouYouStreamIDs,
      updateLocalStream,
      updateRecordStarted,
      updateRecordResumed,
      updateRecordPaused,
      updateRecordStopped,
      updateAdminRestrictSetting,
      updateVideoRequestState,
      updateVideoRequestTime,
      updateVideoAction,
      updateLocalStreamVideo,
      updateUserDefaultVideoInputDevice,
      updateCurrentFacingMode,
      updateRef_participants,
      updateDefVideoID,
      updateAllowed,
      updateDispActiveNames,
      updateP_dispActiveNames,
      updateActiveNames,
      updatePrevActiveNames,
      updateP_activeNames,
      updateMembersReceived,
      updateDeferScreenReceived,
      updateHostFirstSwitch,
      updateMicAction,
      updateScreenAction,
      updateChatAction,
      updateAudioRequestState,
      updateScreenRequestState,
      updateChatRequestState,
      updateAudioRequestTime,
      updateScreenRequestTime,
      updateChatRequestTime,
      updateOldSoundIds,
      updatehostLabel,
      updateMainScreenFilled,
      updateLocalStreamScreen,
      updateScreenAlreadyOn,
      updateChatAlreadyOn,
      updateRedirectURL,
      updateOldAllStreams,
      updateAdminVidID,
      updateStreamNames,
      updateNon_alVideoStreams,
      updateSortAudioLoudness,
      updateAudioDecibels,
      updateMixed_alVideoStreams,
      updateNon_alVideoStreams_muted,
      updatePaginatedStreams,
      updateLocalStreamAudio,
      updateDefAudioID,
      updateUserDefaultAudioInputDevice,
      updateUserDefaultAudioOutputDevice,
      updatePrevAudioInputDevice,
      updatePrevVideoInputDevice,
      updateAudioPaused,
      updateMainScreenPerson,
      updateAdminOnMainScreen,
      updateScreenStates,
      updatePrevScreenStates,
      updateUpdateDateState,
      updateLastUpdate,
      updateNForReadjustRecord,
      updateFixedPageLimit,
      updateRemoveAltGrid,
      updateNForReadjust,
      updateLastReorderTime,
      updateAudStreamNames,
      updateCurrentUserPage,
      updatePrevFacingMode,
      updateMainHeightWidth,
      updatePrevMainHeightWidth,
      updatePrevDoPaginate,
      updateDoPaginate,
      updateShareEnded,
      updateLStreams,
      updateChatRefStreams,
      updateControlHeight,
      updateIsWideScreen,
      updateIsMediumScreen,
      updateIsSmallScreen,
      updateAddGrid,
      updateAddAltGrid,
      updateGridRows,
      updateGridCols,
      updateAltGridRows,
      updateAltGridCols,
      updateNumberPages,
      updateCurrentStreams,
      updateShowMiniView,
      updateNStream,
      updateDefer_receive,
      updateAllAudioStreams,
      updateRemoteScreenStream,
      updateScreenProducer,
      updateLocalScreenProducer,
      updateGotAllVids,
      updatePaginationHeightWidth,
      updatePaginationDirection,
      updateGridSizes,
      updateScreenForceFullDisplay,
      updateMainGridStream,
      updateOtherGridStreams,
      updateAudioOnlyStreams,
        updateTranslationStreams,
      updateVideoInputs,
      updateAudioInputs,
      updateMeetingProgressTime,
      updateMeetingElapsedTime,

      updateMessages,
      updateStartDirectMessage,
      updateDirectMessageDetails,
      updateShowMessagesBadge,

      //event settings
      updateAudioSetting,
      updateVideoSetting,
      updateScreenshareSetting,
      updateChatSetting,

      //display settings
      updateDisplayOption,
      updateAutoWave,
      updateForceFullDisplay,
      updateShowSubtitlesOnCards,
      updatePrevForceFullDisplay,
      updatePrevMeetingDisplayType,

      //waiting room
      updateWaitingRoomFilter,
      updateWaitingRoomList,
      updateWaitingRoomCounter,

      //Requests
      updateRequestFilter,
      updateRequestList,
      updateRequestCounter,

      //total requests and waiting room
      updateTotalReqWait,

      //showAlert modal
      updateIsMenuModalVisible,
      updateIsRecordingModalVisible,
      updateIsSettingsModalVisible,
      updateIsRequestsModalVisible,
      updateIsWaitingModalVisible,
      updateIsCoHostModalVisible,
      updateIsMediaSettingsModalVisible,
      updateIsDisplaySettingsModalVisible,

      //Other Modals
      updateIsParticipantsModalVisible,
      updateIsMessagesModalVisible,
      updateIsPanelistsModalVisible,
      updateIsPermissionsModalVisible,
      updateIsConfirmExitModalVisible,
      updateIsConfirmHereModalVisible,
      updateIsLoadingModalVisible,

      updatePanelists,
      updatePanelistsFocused,
      updateMuteOthersMic,
      updateMuteOthersCamera,
      updatePermissionConfig,

      //translation
      updateTranslationConfig,
      updateTranslationSupported,
      updateMySpokenLanguage,
      updateMySpokenLanguageEnabled,
      updateListenPreferences,
      updateTranslationProducerMap,
      updateAvailableTranslationChannels,
      updateParticipantTranslationState,
      updateTranscripts,
      updateSpeakerTranslationState,
      updateListenerTranslationPreferences,
      updateListenerTranslationOverrides,
      setListenerPreferenceForSpeaker,
      setListenerGlobalPreference,
      clearListenerPreferenceForSpeaker,
      setListenerOverrideToOriginal,
      setListenerOverrideLanguage,
      clearListenerOverride,

      //recording Options
      updateRecordingMediaOptions,
      updateRecordingAudioOptions,
      updateRecordingVideoOptions,
      updateRecordingVideoType,
      updateRecordingVideoOptimized,
      updateRecordingDisplayType,
      updateRecordingAddHLS,
      updateRecordingAddText,
      updateRecordingCustomText,
      updateRecordingCustomTextPosition,
      updateRecordingCustomTextColor,
      updateRecordingNameTags,
      updateRecordingBackgroundColor,
      updateRecordingNameTagsColor,
      updateRecordingOrientationVideo,
      updateClearedToResume,
      updateClearedToRecord,
      updateRecordState,
      updateShowRecordButtons,
      updateRecordingProgressTime,
      updateAudioSwitching,
      updateVideoSwitching,

      //media states
      updateVideoAlreadyOn,
      updateAudioAlreadyOn,
      updateComponentSizes,

      //permissions
      updateHasCameraPermission,
      updateHasAudioPermission,

      //transports
      updateTransportCreated,
      updateLocalTransportCreated,
      updateTransportCreatedVideo,
      updateTransportCreatedAudio,
      updateTransportCreatedScreen,
      updateProducerTransport,
      updateLocalProducerTransport,
      updateVideoProducer,
      updateLocalVideoProducer,
      updateParams,
      updateVideoParams,
      updateAudioParams,
      updateAudioProducer,
      updateAudioLevel,
      updateLocalAudioProducer,
      updateConsumerTransports,
      updateConsumingTransports,

      //polls
      updatePolls,
      updatePoll,
      updateIsPollModalVisible,

      //background
      updateCustomImage,
      updateSelectedImage,
      updateSegmentVideo,
      updateSelfieSegmentation,
      updatePauseSegmentation,
      updateProcessedStream,
      updateKeepBackground,
      updateBackgroundHasChanged,
      updateVirtualStream,
      updateMainCanvas,
      updatePrevKeepBackground,
      updateAppliedBackground,
      updateIsBackgroundModalVisible,
      updateAutoClickBackground,

      //breakout rooms
      updateBreakoutRooms,
      updateCurrentRoomIndex,
      updateCanStartBreakout,
      updateBreakOutRoomStarted,
      updateBreakOutRoomEnded,
      updateHostNewRoom,
      updateLimitedBreakRoom,
      updateMainRoomsLength,
      updateMemberRoom,
      updateIsBreakoutRoomsModalVisible,

      //whiteboard
      updateWhiteboardUsers,
      updateCurrentWhiteboardIndex,
      updateCanStartWhiteboard,
      updateWhiteboardStarted,
      updateWhiteboardEnded,
      updateWhiteboardLimit,
      updateIsWhiteboardModalVisible,
      updateIsConfigureWhiteboardModalVisible,
      updateShapes,
      updateUseImageBackground,
      updateRedoStack,
      updateUndoStack,
      updateCanvasStream,
      updateCanvasWhiteboard,

      //screenboard
      updateCanvasScreenboard,
      updateProcessedScreenStream,
      updateAnnotateScreenStream,
      updateMainScreenCanvas,
      updateIsScreenboardModalVisible,

      checkOrientation,

      updateDevice,
      updateSocket,
      updateLocalSocket,
      updateValidated,

      showAlert,
      getUpdatedAllParams,

      // Custom component props
      customVideoCard,
      customAudioCard,
      customMiniCard,
      videoCardComponent: VideoCardComponentOverride,
      audioCardComponent: AudioCardComponentOverride,
      miniCardComponent: MiniCardComponentOverride,
      miniAudioComponent: MiniAudioComponentOverride,
      miniAudioPlayerComponent: MiniAudioPlayerComponent,
      meetingProgressTimerComponent: MeetingProgressTimerComponent,
    };
  };

  const showAlert = ({
    message,
    type,
    duration = 3000,
  }: {
    message: string;
    type: 'success' | 'danger';
    duration?: number;
  }) => {
    // Alerts are the SDK's only signal for a refused or failed control, so a
    // headless consumer (returnUI={false}) must receive them deterministically.
    // React state alone never publishes; the fields are passed explicitly here
    // because the setters queued below have not committed yet.
    try {
      if (sourceParameters !== null && updateSourceParameters) {
        publishSourceParameters({
          ...getAllParams(),
          ...mediaSFUFunctions(),
          alertMessage: message,
          alertType: type,
          alertVisible: true,
        });
      }
    } catch {
      // Publishing must never block the alert itself.
    }
    // Show an alert message, type is 'danger', 'success', duration is in milliseconds
    setAlertMessage(message);
    setAlertType(type);
    setAlertDuration(duration);
    setAlertVisible(true);
  };

  const closeSidebarManagedModals = () => {
    updateIsMenuModalVisible(false);
    updateIsParticipantsModalVisible(false);
    updateIsMessagesModalVisible(false);
    updateIsRequestsModalVisible(false);
    updateIsWaitingModalVisible(false);
    updateIsCoHostModalVisible(false);
    updateIsMediaSettingsModalVisible(false);
    updateIsDisplaySettingsModalVisible(false);
    updateIsSettingsModalVisible(false);
    updateIsRecordingModalVisible(false);
    updateIsPollModalVisible(false);
    updateIsBreakoutRoomsModalVisible(false);
    updateIsShareEventModalVisible(false);
    updateIsBackgroundModalVisible(false);
    updateIsTranslationSettingsModalVisible(false);
    updateIsPanelistsModalVisible(false);
    updateIsPermissionsModalVisible(false);
    updateIsConfigureWhiteboardModalVisible(false);
    updateIsScreenboardModalVisible(false);
  };

  const prepareSidebarContent = async (
    content: NativeSidebarContent,
  ): Promise<boolean> => {
    let opened = false;
    const markOpened = (updateVisible: (value: boolean) => void) =>
      (value: boolean) => {
        opened = value;
        updateVisible(value);
      };

    switch (content) {
      case 'menu':
        updateIsMenuModalVisible(true);
        return true;
      case 'participants':
        launchParticipants({
          updateIsParticipantsModalVisible: markOpened(updateIsParticipantsModalVisible),
          isParticipantsModalVisible: false,
        });
        return opened;
      case 'messages':
        launchMessages({
          updateIsMessagesModalVisible: markOpened(updateIsMessagesModalVisible),
          isMessagesModalVisible: false,
        });
        return opened;
      case 'requests':
        launchRequests({
          updateIsRequestsModalVisible: markOpened(updateIsRequestsModalVisible),
          isRequestsModalVisible: false,
        });
        return opened;
      case 'waiting':
        launchWaiting({
          updateIsWaitingModalVisible: markOpened(updateIsWaitingModalVisible),
          isWaitingModalVisible: false,
        });
        return opened;
      case 'coHost':
        launchCoHost({
          updateIsCoHostModalVisible: markOpened(updateIsCoHostModalVisible),
          isCoHostModalVisible: false,
        });
        return opened;
      case 'mediaSettings':
        await launchMediaSettings({
          updateIsMediaSettingsModalVisible: markOpened(updateIsMediaSettingsModalVisible),
          isMediaSettingsModalVisible: false,
          audioInputs,
          videoInputs,
          updateAudioInputs,
          updateVideoInputs,
          mediaDevices,
        });
        return opened;
      case 'displaySettings':
        launchDisplaySettings({
          updateIsDisplaySettingsModalVisible: markOpened(updateIsDisplaySettingsModalVisible),
          isDisplaySettingsModalVisible: false,
        });
        return opened;
      case 'eventSettings':
        launchSettings({
          updateIsSettingsModalVisible: markOpened(updateIsSettingsModalVisible),
          isSettingsModalVisible: false,
        });
        return opened;
      case 'recording':
        launchRecording({
          updateIsRecordingModalVisible: markOpened(updateIsRecordingModalVisible),
          isRecordingModalVisible: false,
          showAlert,
          stopLaunchRecord: stopLaunchRecord.current,
          canLaunchRecord: canLaunchRecord.current,
          recordingAudioSupport: recordingAudioSupport.current,
          recordingVideoSupport: recordingVideoSupport.current,
          updateCanRecord,
          updateClearedToRecord,
          recordStarted: recordStarted.current,
          recordPaused: recordPaused.current,
          localUIMode: localUIMode.current,
        });
        return opened;
      case 'polls':
        launchPoll({
          updateIsPollModalVisible: markOpened(updateIsPollModalVisible),
          isPollModalVisible: false,
        });
        return opened;
      case 'breakout':
        launchBreakoutRooms({
          updateIsBreakoutRoomsModalVisible: markOpened(updateIsBreakoutRoomsModalVisible),
          isBreakoutRoomsModalVisible: false,
        });
        return opened;
      case 'shareEvent':
        updateIsShareEventModalVisible(true);
        return true;
      case 'background':
        launchBackground({
          updateIsBackgroundModalVisible: markOpened(updateIsBackgroundModalVisible),
          isBackgroundModalVisible: false,
        });
        return opened;
      case 'translation':
        if (!translationSupported.current) {
          return false;
        }

        updateIsTranslationSettingsModalVisible(true);
        return true;
      case 'panelists':
        launchPanelists({
          updateIsPanelistsModalVisible: markOpened(updateIsPanelistsModalVisible),
          isPanelistsModalVisible: false,
        });
        return opened;
      case 'permissions':
        launchPermissions({
          updateIsPermissionsModalVisible: markOpened(updateIsPermissionsModalVisible),
          isPermissionsModalVisible: false,
        });
        return opened;
      case 'configureWhiteboard':
        launchConfigureWhiteboard({
          updateIsConfigureWhiteboardModalVisible: markOpened(updateIsConfigureWhiteboardModalVisible),
          isConfigureWhiteboardModalVisible: false,
        });
        return opened;
      case 'screenboard':
        updateIsScreenboardModalVisible(true);
        return true;
      default:
        return false;
    }
  };

  const showSidebarContent = async (content: NativeSidebarContent) => {
    closeSidebarManagedModals();
    const opened = await prepareSidebarContent(content);

    if (opened) {
      setActiveSidebarContent(content);
    }

    return opened;
  };

  const openSidebarContent = async (
    content: NativeSidebarContent,
    pushToStack = false,
  ) => {
    if (!shouldUseSidebar) {
      return false;
    }

    const previousContent = activeSidebarContent;
    const opened = await showSidebarContent(content);

    if (opened) {
      if (pushToStack && previousContent !== 'none' && previousContent !== content) {
        setSidebarNavigationStack((previousStack) => [
          ...previousStack,
          previousContent,
        ]);
      } else if (!pushToStack) {
        setSidebarNavigationStack([]);
      }
    }

    return opened;
  };

  const openSidebarContentFromMenu = (content: NativeSidebarContent) => {
    if (!shouldUseSidebar) {
      return false;
    }

    void openSidebarContent(content, activeSidebarContent !== 'none');
    return true;
  };

  const closeSidebar = () => {
    closeSidebarManagedModals();
    setActiveSidebarContent('none');
    setSidebarNavigationStack([]);
  };

  const updatePollSurfaceVisibility = (value: boolean) => {
    if (!shouldUseSidebar) {
      updateIsPollModalVisible(value);
      return;
    }

    if (value) {
      if (activeSidebarContent === 'polls') {
        updateIsPollModalVisible(true);
        return;
      }

      void openSidebarContent('polls', activeSidebarContent !== 'none');
      return;
    }

    if (activeSidebarContent === 'polls') {
      closeSidebar();
      return;
    }

    updateIsPollModalVisible(false);
  };

  useEffect(() => {
    const activePoll = (
      poll.current?.status === 'active'
        ? poll.current
        : polls.current.find((existingPoll) => existingPoll?.status === 'active') || null
    );

    if (!activePoll?.id) {
      lastAutoOpenedPollId.current = '';
      return;
    }

    const hasVoted = Boolean(activePoll.voters?.[member.current]);
    const pollSurfaceVisible = shouldUseSidebar
      ? activeSidebarContent === 'polls'
      : isPollModalVisible;

    if (islevel.current === '2' || hasVoted || pollSurfaceVisible) {
      lastAutoOpenedPollId.current = activePoll.id;
      return;
    }

    if (lastAutoOpenedPollId.current === activePoll.id) {
      return;
    }

    lastAutoOpenedPollId.current = activePoll.id;
    updatePollSurfaceVisibility(true);
  }, [activeSidebarContent, isPollModalVisible, pollUiVersion, shouldUseSidebar]);

  useEffect(() => {
    closeSidebarManagedModals();
    setActiveSidebarContent('none');
    setSidebarNavigationStack([]);
  }, [validated]);

  const sidebarNavigateBack = () => {
    setSidebarNavigationStack((previousStack) => {
      const nextStack = [...previousStack];
      const previousContent = nextStack.pop();

      if (previousContent) {
        void showSidebarContent(previousContent);
      } else {
        closeSidebar();
      }

      return nextStack;
    });
  };

  const renderSidebarContainer = ({
    defaultContainer,
  }: {
    defaultContainer: React.ReactNode;
    dimensions: { width: number; height: number };
  }) => {
    if (!React.isValidElement(defaultContainer)) {
      return defaultContainer;
    }

    const overlay = React.Children.toArray((defaultContainer as any).props.children)[0];
    if (!React.isValidElement(overlay)) {
      return defaultContainer;
    }

    const content = React.Children.toArray((overlay as any).props.children)[0];
    if (!React.isValidElement(content)) {
      return defaultContainer;
    }

    // Inject flex: 1 into any ScrollView child so it fills the space between
    // the header and footer when embedded in the sidebar panel.
    const mappedChildren = React.Children.map(
      (content as any).props.children,
      (child: React.ReactNode) => {
        if (!React.isValidElement(child)) return child;
        const c = child as React.ReactElement<any>;
        // ScrollView has contentContainerStyle; FlatList additionally has a data prop
        if (c.props.contentContainerStyle !== undefined && c.props.data === undefined) {
          return React.cloneElement(c, {
            style: [c.props.style, { flex: 1 }],
          });
        }
        return child;
      }
    );

    return React.cloneElement(content as React.ReactElement<any>, {
      style: [
        (content as React.ReactElement<any>).props.style,
        nativeSidebarStyles.embeddedModalContent,
      ],
      children: mappedChildren,
    });
  };

  //state variables for the control buttons
  const [micActive, setMicActive] = useState(
    audioAlreadyOn.current ? audioAlreadyOn.current : false,
  ); // True if the mic is active
  const [videoActive, setVideoActive] = useState(
    videoAlreadyOn.current ? videoAlreadyOn.current : false,
  ); // True if the video is active
  const [screenShareActive, setScreenShareActive] = useState(false); // True if the screen share is active
  const [endCallActive] = useState(false); // True if the end call button is active
  const [participantsActive] = useState(false); // True if the participants button is active

  const renderAttachedSidebarContent = ({
    defaultContent,
  }: {
    defaultContent: React.ReactNode;
    dimensions: { width: number; height: number };
  }) =>
    shouldUseSidebar && activeSidebarContent !== 'none' ? (
      attachedSidebarVisible ? (
        <View style={nativeSidebarStyles.aspectRow}>
          <View style={nativeSidebarStyles.aspectMainColumn}>
            {defaultContent}
          </View>
          {renderNativeSidebar()}
        </View>
      ) : (
        <View style={nativeSidebarStyles.detachedOverlayHost}>
          {defaultContent}
          {renderNativeSidebar()}
        </View>
      )
    ) : (
      defaultContent
    );

  closeAll.current = () => {
    if (recordTimerInterval.current) clearInterval(recordTimerInterval.current);
    recordTimerInterval.current = null;
    if (localStreamScreen.current) finishCustomScreenCapture({ socket: socket.current }).catch((): void => undefined);
    closeRoomConnections({
      streams: [
        localStream.current, localStreamAudio.current, localStreamVideo.current, localStreamScreen.current, virtualStream.current,
        processedStream.current, segmentVideo.current, canvasStream.current, processedScreenStream.current,
      ],
      producers: [
        audioProducer.current, localAudioProducer.current, videoProducer.current, localVideoProducer.current,
        screenProducer.current, localScreenProducer.current, screenAudioProducer.current,
      ],
      transports: [
        producerTransport.current, localProducerTransport.current,
        ...consumerTransports.current.map((one) => one?.consumerTransport),
      ],
      sockets: [...consume_sockets.current.map((one) => Object.values(one)[0]), localSocket.current, socket.current],
    });
  };
  const leaves = useRef(leaveOnUnmount);
  leaves.current = leaveOnUnmount && !useLocalUIMode;
  const left = useRef(false);
  const leaving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    // Off the screen and on it again in one step, as StrictMode and a change of your code do it, is not leaving.
    clearTimeout(leaving.current);
    gone.current = false;
    if (left.current) {
      // Hidden for a while and shown again: the call in it is over.
      left.current = false;
      setValidated(false);
    }
    return () => {
      if (!leaves.current) return;
      leaving.current = setTimeout(() => {
        gone.current = true;
        const from = roomName.current;
        roomName.current = ''; // the room's clock stops by this
        // Also while the connection is lost and being made again: a socket that is not told would come back.
        if (!socket.current?.disconnect) return;
        left.current = true;
        if (socket.current.connected && wasInRoom.current) {
          // On purpose, so the others see it now: the server keeps the place of somebody who only drops out. A host leaves,
          // too, and does not end the room for everyone.
          confirmExit({
            socket: socket.current,
            localSocket: localSocket.current ?? undefined,
            member: member.current,
            roomName: from,
            endRoomOnHostExit: false,
          }).catch((): void => undefined);
        }
        closeAll.current();
      }, 0);
    };
  }, []);

  // config.start: once, when the room can carry media, and only what this person may turn on without asking.
  const startsWith = useRef(config?.start);
  startsWith.current = config?.start;
  useEffect(() => {
    if (!validated || useLocalUIMode || !(startsWith.current?.microphone || startsWith.current?.camera)) return undefined;
    let stopped = false;
    let tries = 0;
    const allowed = async (kind: 'audioSetting' | 'videoSetting') =>
      islevel.current === '2' ||
      (await checkPermission({
        permissionType: kind,
        audioSetting: audioSetting.current,
        videoSetting: videoSetting.current,
        screenshareSetting: screenshareSetting.current,
        chatSetting: chatSetting.current,
        permissionConfig: currentParamsReaderRef.current().permissionConfig,
        participantLevel: islevel.current,
      })) === 0;
    const timer = setInterval(async () => {
      tries += 1;
      const parameters = () => currentParamsReaderRef.current();
      if (tries > 150) clearInterval(timer);
      if (!getRoomReadiness({ parameters: parameters() as any }).ready) return;
      clearInterval(timer);
      const first = startsWith.current;
      try {
        if (!stopped && first?.microphone && !audioAlreadyOn.current && (await allowed('audioSetting'))) {
          await clickAudio({ parameters: parameters() });
        }
        if (!stopped && first?.camera && !videoAlreadyOn.current && (await allowed('videoSetting'))) {
          await clickVideo({ parameters: parameters() });
        }
      } catch (error) {
        console.warn('[MediaSFU] config.start could not turn on the microphone or camera.', error);
      }
    }, 400);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [validated]);

  // Android's back button closes what is open; in the room itself it asks before leaving. Windows close by themselves.
  const goBack = useRef<() => boolean>(() => false);
  goBack.current = () => {
    if (!look || !validated) return false;
    if (activeSidebarContent !== 'none') {
      if (sidebarNavigationStack.length) sidebarNavigateBack();
      else closeSidebar();
      return true;
    }
    if (hidden?.includes('leave')) return false;
    updateIsConfirmExitModalVisible(true);
    return true;
  };
  useEffect(() => {
    if (Platform.OS !== 'android' || !config) return undefined;
    const back = BackHandler.addEventListener('hardwareBackPress', () => goBack.current());
    return () => back.remove();
  }, [Boolean(config)]);

  const recordButton = [
    // recording button (to launch recording modal)
    // Replace or remove any of the buttons as you wish
    {
      part: 'record',
      icon: 'record-vinyl',
      text: 'Record',
      onPress: () => {
        if (shouldUseSidebar) {
          void openSidebarContent('recording');
          return;
        }

        // Action for the Record button
        launchRecording({
          updateIsRecordingModalVisible: updateIsRecordingModalVisible,
          isRecordingModalVisible: isRecordingModalVisible,
          showAlert: showAlert,
          stopLaunchRecord: stopLaunchRecord.current,
          canLaunchRecord: canLaunchRecord.current,
          recordingAudioSupport: recordingAudioSupport.current,
          recordingVideoSupport: recordingVideoSupport.current,
          updateCanRecord: updateCanRecord,
          updateClearedToRecord: updateClearedToRecord,
          recordStarted: recordStarted.current,
          recordPaused: recordPaused.current,
          localUIMode: localUIMode.current,
        });
      },
      activeColor: neutralControlIconColor,
      inActiveColor: neutralControlIconColor,
      show: true,
    },
  ];

  const recordButtons = [
    // recording state control and recording timer buttons
    // Replace or remove any of the buttons as you wish

    // Refer to ControlButtonsAltComponent for more details on how to add custom buttons

    {
      part: 'record',
      // name: 'Pause',
      icon: 'play-circle',
      active: recordPaused.current === false,
      onPress: () => {
        updateRecording({
          parameters: { ...getAllParams(), ...mediaSFUFunctions() },
        });
      },
      activeColor: neutralControlIconColor,
      inActiveColor: neutralControlIconColor,
      alternateIcon: 'pause-circle',
      show: true,
    },
    {
      part: 'record',
      // name: 'Stop',
      icon: 'stop-circle',
      active: false,
      onPress: () => {
        stopRecording({
          parameters: { ...getAllParams(), ...mediaSFUFunctions() },
        });
      },
      activeColor: 'green',
      inActiveColor: neutralControlIconColor,
      show: true,
    },
    {
      part: 'record',
      // name: 'Timer',
      customComponent: (
        <View
          style={{
            backgroundColor: 'transparent',
            borderWidth: 0,
            padding: 0,
            margin: 2,
          }}
        >
          <Text
            style={{
              backgroundColor: 'transparent',
              borderWidth: 0,
              padding: 0,
              margin: 0,
            }}
          >
            {recordingProgressTime}
          </Text>
        </View>
      ),
      show: true,
    },
    {
      part: 'record',
      // name: 'Status',
      icon: 'dot-circle',
      active: false,
      onPress: () => console.log('Status pressed'),
      activeColor: neutralControlIconColor,
      inActiveColor: recordPaused.current === false ? 'red' : 'yellow',
      show: true,
    },
    {
      part: 'record',
      // name: 'Settings',
      icon: 'cog',
      active: false,
      onPress: () => {
        if (shouldUseSidebar) {
          void openSidebarContent('recording', activeSidebarContent !== 'none');
          return;
        }

        launchRecording({
          updateIsRecordingModalVisible: updateIsRecordingModalVisible,
          isRecordingModalVisible: isRecordingModalVisible,
          showAlert: showAlert,
          stopLaunchRecord: stopLaunchRecord.current,
          canLaunchRecord: canLaunchRecord.current,
          recordingAudioSupport: recordingAudioSupport.current,
          recordingVideoSupport: recordingVideoSupport.current,
          updateCanRecord: updateCanRecord,
          updateClearedToRecord: updateClearedToRecord,
          recordStarted: recordStarted.current,
          recordPaused: recordPaused.current,
          localUIMode: localUIMode.current,
        });
      },
      activeColor: 'green',
      inActiveColor: neutralControlIconColor,
      show: true,
    },
  ];

  const customMenuButtons: CustomButton[] = [
    // buttons for the custom menu modal (as used for webinars and conferences)
    // Replace or remove any of the buttons as you wish

    // Refer to customButtons for more details on how to add custom buttons

    {
      part: 'theme',
      icon: isDarkMode ? 'sun' : 'moon',
      text: isDarkMode ? 'Light Mode' : 'Dark Mode',
      action: () => updateIsDarkMode(!isDarkMode),
      show: true,
    },

    {
      part: 'record',
      icon: 'record-vinyl',
      text: 'Record',
      action: () => {
        if (openSidebarContentFromMenu('recording')) return;
        // Action for the Record button
        launchRecording({
          updateIsRecordingModalVisible: updateIsRecordingModalVisible,
          isRecordingModalVisible: isRecordingModalVisible,
          showAlert: showAlert,
          stopLaunchRecord: stopLaunchRecord.current,
          canLaunchRecord: canLaunchRecord.current,
          recordingAudioSupport: recordingAudioSupport.current,
          recordingVideoSupport: recordingVideoSupport.current,
          updateCanRecord: updateCanRecord,
          updateClearedToRecord: updateClearedToRecord,
          recordStarted: recordStarted.current,
          recordPaused: recordPaused.current,
          localUIMode: localUIMode.current,
        });
      },
      show: !showRecordButtons && islevel.current === '2',
    },
    {
      part: 'record',
      customComponent: (
        <ControlButtonsAlt
          buttons={recordButtons}
          direction="horizontal"
          showAspect
        />
      ),
      show: showRecordButtons && islevel.current === '2',
      action: () => {
        console.log('record buttons pressed');
      },
    },
    {
      part: 'eventSettings',
      icon: 'cog', // Use any Font Awesome 5 icon here
      text: 'Event Settings',
      action: () => {
        if (openSidebarContentFromMenu('eventSettings')) return;
        // Action for the Event Settings button
        launchSettings({
          updateIsSettingsModalVisible: updateIsSettingsModalVisible,
          isSettingsModalVisible: isSettingsModalVisible,
        });
      },
      show: islevel.current === '2',
    },
    {
      part: 'requests',
      icon: 'users',
      text: 'Requests',
      action: () => {
        if (openSidebarContentFromMenu('requests')) return;
        // Action for the Requests button
        launchRequests({
          updateIsRequestsModalVisible: updateIsRequestsModalVisible,
          isRequestsModalVisible: isRequestsModalVisible,
        });
      },
      show:
        islevel.current === '2' ||
        !!(coHost.current &&
          coHost.current === member.current &&
          coHostResponsibility.current.find((item) => item.name === 'media')
            ?.value === true),
    },
    {
      part: 'waiting',
      icon: 'clock',
      text: 'Waiting',
      action: () => {
        if (openSidebarContentFromMenu('waiting')) return;
        // Action for the Waiting button
        launchWaiting({
          updateIsWaitingModalVisible: updateIsWaitingModalVisible,
          isWaitingModalVisible: isWaitingModalVisible,
        });
      },
      show:
        islevel.current === '2' ||
        !!(coHost.current &&
          coHost.current === member.current &&
          coHostResponsibility.current.find((item) => item.name === 'waiting')
            ?.value === true),
    },
    {
      part: 'coHost',
      icon: 'user-plus',
      text: 'Co-host',
      action: () => {
        if (openSidebarContentFromMenu('coHost')) return;
        // Action for the Co-host button
        launchCoHost({
          updateIsCoHostModalVisible: updateIsCoHostModalVisible,
          isCoHostModalVisible: isCoHostModalVisible,
        });
      },
      show: islevel.current === '2',
    },
    {
      part: 'devices',
      icon: 'tools',
      text: 'Set Media',
      action: () => {
        if (openSidebarContentFromMenu('mediaSettings')) return;
        // Action for the Set Media button
        launchMediaSettings({
          updateIsMediaSettingsModalVisible: updateIsMediaSettingsModalVisible,
          isMediaSettingsModalVisible: isMediaSettingsModalVisible,
          audioInputs: audioInputs,
          videoInputs: videoInputs,
          updateAudioInputs: updateAudioInputs,
          updateVideoInputs: updateVideoInputs,
          mediaDevices: mediaDevices,
        });
      },
      show: true,
    },
    {
      part: 'panelists',
      icon: 'user-tie',
      text: 'Panelists',
      action: () => {
        if (openSidebarContentFromMenu('panelists')) return;
        launchPanelists({
          updateIsPanelistsModalVisible,
          isPanelistsModalVisible,
        });
      },
      show: eventType.current === 'webinar' && islevel.current === '2',
    },
    {
      part: 'permissions',
      icon: 'user-shield',
      text: 'Permissions',
      action: () => {
        if (openSidebarContentFromMenu('permissions')) return;
        launchPermissions({
          updateIsPermissionsModalVisible,
          isPermissionsModalVisible,
        });
      },
      show: islevel.current === '2',
    },
    {
      part: 'translation',
      icon: 'globe',
      text: 'Translation',
      action: () => {
        if (openSidebarContentFromMenu('translation')) return;
        updateIsTranslationSettingsModalVisible(true);
      },
      show: translationSupportedState,
    },
    {
      part: 'whiteboard',
      icon: 'pen',
      text: 'Whiteboard',
      action: () => {
        if (openSidebarContentFromMenu('configureWhiteboard')) return;
        launchConfigureWhiteboard({
          updateIsConfigureWhiteboardModalVisible,
          isConfigureWhiteboardModalVisible,
        });
      },
      show: islevel.current === '2',
    },
    {
      part: 'display',
      icon: 'desktop',
      text: 'Display',
      action: () => {
        if (openSidebarContentFromMenu('displaySettings')) return;
        // Action for the Display button
        launchDisplaySettings({
          updateIsDisplaySettingsModalVisible:
            updateIsDisplaySettingsModalVisible,
          isDisplaySettingsModalVisible: isDisplaySettingsModalVisible,
        });
      },
      show: true,
    },
    {
      part: 'polls',
      icon: 'poll',
      text: 'Poll',
      action: () => {
        if (openSidebarContentFromMenu('polls')) return;
        // Action for the Poll button
        launchPoll({
          updateIsPollModalVisible: updateIsPollModalVisible,
          isPollModalVisible: isPollModalVisible,
        });
      },
      show: true,
    },

    {
      part: 'breakoutRooms',
      icon: 'user-friends',
      text: 'Breakout Rooms',
      action: () => {
        if (openSidebarContentFromMenu('breakout')) return;
        // Action for the Breakout Rooms button
        launchBreakoutRooms({
          updateIsBreakoutRoomsModalVisible: updateIsBreakoutRoomsModalVisible,
          isBreakoutRoomsModalVisible: isBreakoutRoomsModalVisible,
        });
      },
      show: islevel.current === '2',
    },
  ];

  const controlBroadcastButtons: ButtonTouch[] = [
    // control buttons for broadcast
    // Replace or remove any of the buttons as you wish

    // Refer to ControlButtonsComponentTouch.js for more details on how to add custom buttons

    {
      part: 'theme',
      // theme toggle button
      customComponent: (
        <FontAwesome5 name={isDarkMode ? 'sun' : 'moon'} size={24} color={neutralControlIconColor} solid />
      ),
      onPress: () => updateIsDarkMode(!isDarkMode),
      show: true,
    },

    {
      part: 'people',
      // users button
      icon: 'users',
      active: true,
      alternateIcon: 'users',
      onPress: () => {
        if (shouldUseSidebar) {
          void openSidebarContent('participants');
          return;
        }

        launchParticipants({
          updateIsParticipantsModalVisible,
          isParticipantsModalVisible: isParticipantsModalVisible,
        });
      },
      activeColor: neutralControlIconColor,
      inActiveColor: neutralControlIconColor,
      show: islevel.current === '2',
    },

    {
      part: 'invite',
      // share button
      icon: 'share-alt',
      active: true,
      alternateIcon: 'share-alt',
      onPress: () => {
        if (shouldUseSidebar) {
          void openSidebarContent('shareEvent');
          return;
        }

        updateIsShareEventModalVisible(!isShareEventModalVisible);
      },
      activeColor: neutralControlIconColor,
      inActiveColor: neutralControlIconColor,
      show: true,
    },
    {
      part: 'chat',
      customComponent: (
        <View style={{ position: 'relative' }}>
          {/* Your icon */}
          <FontAwesome5 name="comments" size={24} color={isDarkMode ? 'white' : 'black'} />
          {/* Conditionally render a badge */}
          {showMessagesBadge && (
            <View
              style={{
                position: 'absolute',
                top: -2,
                right: -2,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  backgroundColor: 'red',
                  borderRadius: 12,
                  paddingHorizontal: 4,
                  paddingVertical: 4,
                }}
              >
                <Text
                  style={{ color: 'white', fontSize: 12, fontWeight: 'bold' }}
                />
              </View>
            </View>
          )}
        </View>
      ),
      show: true,
      onPress: () => {
        if (shouldUseSidebar) {
          void openSidebarContent('messages');
          return;
        }

        launchMessages({
          updateIsMessagesModalVisible,
          isMessagesModalVisible: isMessagesModalVisible,
        });
      },
    },
    {
      part: 'camera',
      // switch camera button
      icon: 'sync',
      active: true,
      alternateIcon: 'sync',
      onPress: () =>
        switchVideoAlt({
          parameters: {
            ...getAllParams(),
            ...mediaSFUFunctions(),
          },
        }),
      activeColor: neutralControlIconColor,
      inActiveColor: neutralControlIconColor,
      show: islevel.current === '2',
    },
    {
      part: 'camera',
      name: showButtonLabels ? (videoActive ? 'Video Off' : 'Video On') : undefined,
      icon: 'video-slash',
      alternateIcon: 'video',
      active: videoActive,
      color: neutralControlIconColor,
      onPress: () =>
        clickVideo({
          parameters: {
            ...getAllParams(),
            ...mediaSFUFunctions(),
          },
        }),
      show: islevel.current === '2',
      activeColor: 'green',
      inActiveColor: 'red',
    },
    {
      part: 'microphone',
      name: showButtonLabels ? (micActive ? 'Mute' : 'Unmute') : undefined,
      icon: 'microphone-slash',
      alternateIcon: 'microphone',
      active: micActive,
      color: neutralControlIconColor,
      onPress: () =>
        clickAudio({
          parameters: {
            ...getAllParams(),
            ...mediaSFUFunctions(),
          },
        }),
      activeColor: 'green',
      inActiveColor: 'red',
      show: islevel.current === '2',
    },
    {
      part: 'leave',
      // name: 'End Call',
      icon: 'phone',
      active: endCallActive,
      onPress: () =>
        launchConfirmExit({
          updateIsConfirmExitModalVisible,
          isConfirmExitModalVisible: isConfirmExitModalVisible,
        }),
      activeColor: 'green',
      inActiveColor: 'red',
      show: true,
    },
    {
      part: 'leave',
      // name: 'End Call',
      icon: 'phone',
      active: endCallActive,
      onPress: () => console.log('End Call pressed'), // not in use
      activeColor: 'transparent',
      inActiveColor: 'transparent',
      backgroundColor: { default: 'transparent' },
      show: true,
    },
  ];

  const controlChatButtons = [
    // control buttons for chat
    // Replace or remove any of the buttons as you wish

    // Refer to ControlButtonsComponentTouch.js for more details on how to add custom buttons

    {
      part: 'invite',
      // share button
      icon: 'share-alt',
      active: true,
      alternateIcon: 'share-alt',
      onPress: () => {
        if (shouldUseSidebar) {
          void openSidebarContent('shareEvent');
          return;
        }

        updateIsShareEventModalVisible(!isShareEventModalVisible);
      },
      activeColor: neutralControlIconColor,
      inActiveColor: neutralControlIconColor,
      show: true,
    },
    {
      part: 'chat',
      customComponent: (
        <View style={{ position: 'relative' }}>
          {/* Your icon */}
          <FontAwesome5 name="comments" size={24} color={isDarkMode ? 'white' : 'black'} />
          {/* Conditionally render a badge */}
          {showMessagesBadge && (
            <View
              style={{
                position: 'absolute',
                top: -2,
                right: -2,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  backgroundColor: 'red',
                  borderRadius: 12,
                  paddingHorizontal: 4,
                  paddingVertical: 4,
                }}
              >
                <Text
                  style={{ color: 'white', fontSize: 12, fontWeight: 'bold' }}
                />
              </View>
            </View>
          )}
        </View>
      ),

      onPress: () => {
        if (shouldUseSidebar) {
          void openSidebarContent('messages');
          return;
        }

        launchMessages({
          updateIsMessagesModalVisible,
          isMessagesModalVisible: isMessagesModalVisible,
        });
      },
      show: true,
    },
    {
      part: 'camera',
      // switch camera button
      icon: 'sync',
      active: true,
      alternateIcon: 'sync',
      onPress: () =>
        switchVideoAlt({
          parameters: {
            ...getAllParams(),
            ...mediaSFUFunctions(),
          },
        }),
      activeColor: neutralControlIconColor,
      inActiveColor: neutralControlIconColor,
      show: true,
    },

    {
      part: 'camera',
      name: showButtonLabels ? (videoActive ? 'Video Off' : 'Video On') : undefined,
      icon: 'video-slash',
      alternateIcon: 'video',
      active: videoActive,
      color: neutralControlIconColor,
      onPress: () =>
        clickVideo({
          parameters: {
            ...getAllParams(),
            ...mediaSFUFunctions(),
          },
        }),
      activeColor: 'green',
      inActiveColor: 'red',
      show: true,
    },

    {
      part: 'microphone',
      name: showButtonLabels ? (micActive ? 'Mute' : 'Unmute') : undefined,
      icon: 'microphone-slash',
      alternateIcon: 'microphone',
      active: micActive,
      color: neutralControlIconColor,
      onPress: () =>
        clickAudio({
          parameters: {
            ...getAllParams(),
            ...mediaSFUFunctions(),
          },
        }),
      activeColor: 'green',
      inActiveColor: 'red',
      show: true,
    },

    {
      part: 'leave',
      // name: 'End Call',
      icon: 'phone',
      active: endCallActive,
      onPress: () =>
        launchConfirmExit({
          updateIsConfirmExitModalVisible,
          isConfirmExitModalVisible: isConfirmExitModalVisible,
        }),
      activeColor: 'green',
      inActiveColor: 'red',
      show: true,
    },
  ];

  const controlButtons = [
    // control buttons for webinar and conference events
    // Replace or remove any of the buttons as you wish

    // Refer to ControlButtonsComponent.js for more details on how to add custom buttons

    {
      part: 'microphone',
      name: showButtonLabels ? (micActive ? 'Mute' : 'Unmute') : undefined,
      icon: 'microphone-slash',
      alternateIcon: 'microphone',
      active: micActive,
      color: neutralControlIconColor,
      onPress: () =>
        clickAudio({
          parameters: {
            ...getAllParams(),
            ...mediaSFUFunctions(),
          },
        }),
      activeColor: 'green',
      inActiveColor: 'red',
      disabled: audioSwitching,
      show: true,
    },

    {
      part: 'camera',
      name: showButtonLabels ? (videoActive ? 'Video Off' : 'Video On') : undefined,
      icon: 'video-slash',
      alternateIcon: 'video',
      active: videoActive,
      color: neutralControlIconColor,
      onPress: () =>
        clickVideo({
          parameters: {
            ...getAllParams(),
            ...mediaSFUFunctions(),
          },
        }),
      activeColor: 'green',
      inActiveColor: 'red',
      disabled: videoSwitching,
      show: true,
    },
    {
      part: 'screenShare',
      name: showButtonLabels ? (screenShareActive ? 'Stop Share' : 'Share Screen') : undefined,
      color: neutralControlIconColor,
      customComponent: (
        <View
          style={{
            position: 'relative',
            width: 24,
            height: 24,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <FontAwesome5
            name="desktop"
            size={24}
            color={screenShareActive ? '#22c55e' : neutralControlIconColor}
          />
          {!screenShareActive && (
            <FontAwesome5
              name="ban"
              size={18}
              color="#ef4444"
              style={{ position: 'absolute', top: -3, right: -3 }}
            />
          )}
        </View>
      ),
      onPress: () => {
        clickScreenShare({
          parameters: {
            ...getAllParams(),
            ...mediaSFUFunctions(),
          },
        });
      },
      show: true,
    },
    {
      part: 'leave',
      name: showButtonLabels ? 'End' : undefined,
      icon: 'phone',
      active: endCallActive,
      color: neutralControlIconColor,
      onPress: () =>
        launchConfirmExit({
          updateIsConfirmExitModalVisible,
          isConfirmExitModalVisible: isConfirmExitModalVisible,
        }),
      activeColor: 'green',
      inActiveColor: 'red',
      disabled: false,
      show: true,
    },
    {
      part: 'people',
      name: showButtonLabels ? 'People' : undefined,
      icon: 'users',
      active: participantsActive,
      color: neutralControlIconColor,
      onPress: () => {
        if (shouldUseSidebar) {
          void openSidebarContent('participants');
          return;
        }

        launchParticipants({
          updateIsParticipantsModalVisible,
          isParticipantsModalVisible: isParticipantsModalVisible,
        });
      },
      activeColor: neutralControlIconColor,
      inActiveColor: neutralControlIconColor,
      disabled: false,
      show: true,
    },
    {
      part: 'menu',
      customComponent: (
        <View style={{ position: 'relative' }}>
          <FontAwesome5 name="bars" size={24} color={isDarkMode ? 'white' : 'black'} />
          <View
            style={{
              position: 'absolute',
              top: -8,
              right: -8,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                backgroundColor: 'red',
                borderRadius: 12,
                paddingHorizontal: 4,
                paddingVertical: 4,
              }}
            >
              <Text
                style={{ color: 'white', fontSize: 12, fontWeight: 'bold' }}
              >
                {totalReqWait.current}
              </Text>
            </View>
          </View>
        </View>
      ),
      accessibilityLabel: 'Menu',
      name: showButtonLabels ? 'Menu' : undefined,
      color: neutralControlIconColor,
      onPress: () => {
        if (shouldUseSidebar) {
          void openSidebarContent('menu');
          return;
        }

        launchMenuModal({
          updateIsMenuModalVisible,
          isMenuModalVisible: isMenuModalVisible,
        });
      },
      show: true,
    },
    {
      part: 'chat',
      customComponent: (
        <View style={{ position: 'relative' }}>
          {/* Your icon */}
          <FontAwesome5 name="comments" size={24} color={isDarkMode ? 'white' : 'black'} />
          {/* Conditionally render a badge */}
          {showMessagesBadge && (
            <View
              style={{
                position: 'absolute',
                top: -6,
                right: -6,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  backgroundColor: 'red',
                  borderRadius: 12,
                  paddingHorizontal: 4,
                  paddingVertical: 4,
                }}
              >
                <Text
                  style={{ color: 'white', fontSize: 8, fontWeight: 'bold' }}
                >
                  *
                </Text>
              </View>
            </View>
          )}
        </View>
      ),
      accessibilityLabel: 'Chat',
      name: showButtonLabels ? 'Chat' : undefined,
      color: neutralControlIconColor,

      onPress: () => {
        if (shouldUseSidebar) {
          void openSidebarContent('messages');
          return;
        }

        launchMessages({
          updateIsMessagesModalVisible,
          isMessagesModalVisible: isMessagesModalVisible,
        });
      },
      show: true,
    },
    ...(shouldAttachSidebar
      ? [
          ...(islevel.current === '2'
            ? [
                {
                  part: 'record',
                  icon: 'record-vinyl',
                  active: recordStarted.current && !recordStopped.current,
                  name: showButtonLabels
                    ? (
                        recordStarted.current && !recordStopped.current
                          ? (recordPaused.current ? 'Paused' : 'Recording')
                          : 'Record'
                      )
                    : undefined,
                  color: neutralControlIconColor,
                  onPress: () => {
                    openSidebarContentFromMenu('recording');
                  },
                  activeColor: recordPaused.current ? '#facc15' : '#ef4444',
                  inActiveColor: neutralControlIconColor,
                  disabled: false,
                  show: true,
                },
              ]
            : []),
          {
            part: 'devices',
            icon: 'cog',
            active: false,
            name: showButtonLabels ? 'Media' : undefined,
            color: neutralControlIconColor,
            onPress: () => {
              openSidebarContentFromMenu('mediaSettings');
            },
            activeColor: '#22c55e',
            inActiveColor: neutralControlIconColor,
            disabled: false,
            show: true,
          },
          {
            part: 'display',
            icon: 'th-large',
            active: false,
            name: showButtonLabels ? 'Display' : undefined,
            color: neutralControlIconColor,
            onPress: () => {
              openSidebarContentFromMenu('displaySettings');
            },
            activeColor: '#22c55e',
            inActiveColor: neutralControlIconColor,
            disabled: false,
            show: true,
          },
          ...((islevel.current === '2' || youAreCoHost.current)
            ? [
                {
                  part: 'requests',
                  customComponent: (
                    <View style={{ position: 'relative' }}>
                      <FontAwesome5 name="hand-paper" size={24} color={neutralControlIconColor} />
                      {requestCounter.current > 0 && (
                        <View
                          style={{
                            position: 'absolute',
                            top: -6,
                            right: -6,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <View
                            style={{
                              backgroundColor: '#ef4444',
                              borderRadius: 12,
                              paddingHorizontal: 4,
                              paddingVertical: 4,
                            }}
                          >
                            <Text
                              style={{ color: 'white', fontSize: 8, fontWeight: 'bold' }}
                            >
                              {requestCounter.current}
                            </Text>
                          </View>
                        </View>
                      )}
                    </View>
                  ),
                  name: showButtonLabels ? 'Requests' : undefined,
                  color: neutralControlIconColor,
                  onPress: () => {
                    openSidebarContentFromMenu('requests');
                  },
                  show: true,
                },
              ]
            : []),
          ...((islevel.current === '2' || polls.current.length > 0)
            ? [
                {
                  part: 'polls',
                  icon: 'poll',
                  active: false,
                  name: showButtonLabels ? 'Polls' : undefined,
                  color: neutralControlIconColor,
                  onPress: () => {
                    openSidebarContentFromMenu('polls');
                  },
                  activeColor: '#22c55e',
                  inActiveColor: neutralControlIconColor,
                  disabled: false,
                  show: true,
                },
              ]
            : []),
          ...(islevel.current === '2'
            ? [
                {
                  part: 'breakoutRooms',
                  icon: 'object-ungroup',
                  active: false,
                  name: showButtonLabels ? 'Rooms' : undefined,
                  color: neutralControlIconColor,
                  onPress: () => {
                    openSidebarContentFromMenu('breakout');
                  },
                  activeColor: '#22c55e',
                  inActiveColor: neutralControlIconColor,
                  disabled: false,
                  show: true,
                },
              ]
            : []),
        ]
      : []),
  ];

  useEffect(() => {
    // listen to changes in recording state and update the recording status indicator accordingly
    // red - recording, yellow - paused, green - stopped (not recording)
    if (recordStarted && !recordStopped) {
      if (!recordPaused) {
        setRecordState('red');
      } else {
        setRecordState('yellow');
      }
    } else {
      setRecordState('green');
    }
  }, [recordStarted, recordPaused, recordStopped]);

  const renderSidebarContent = () => {
    const commonSidebarProps = {
      renderContainer: renderSidebarContainer,
      renderMode: 'sidebar' as const,
      isDarkMode,
    };

    switch (activeSidebarContent) {
      case 'menu':
        return (
          <MenuModalComponent
            {...commonSidebarProps}
            backgroundColor={themedMenuColor}
            isVisible={isMenuModalVisible}
            onClose={closeSidebar}
            customButtons={withoutHidden(customMenuButtons, hidden)}
            {...(hidden?.includes('invite') ? { shareButtons: false } : {})}
            roomName={roomName.current}
            adminPasscode={adminPasscode.current}
            islevel={islevel.current}
            eventType={eventType.current}
            localLink={localLink}
          />
        );
      case 'participants':
        return (
          <ParticipantsModalComponent
            {...commonSidebarProps}
            backgroundColor={themedSurfaceColor}
            isParticipantsModalVisible={isParticipantsModalVisible}
            onParticipantsClose={closeSidebar}
            participantsCounter={participantsCounter.current}
            onParticipantsFilterChange={onParticipantsFilterChange}
            parameters={{
              updateParticipants,
              updateIsParticipantsModalVisible,
              updateDirectMessageDetails,
              updateStartDirectMessage,
              updateIsMessagesModalVisible,
              showAlert,
              filteredParticipants: filteredParticipants.current,
              participants: filteredParticipants.current,
              roomName: roomName.current,
              islevel: islevel.current,
              member: member.current,
              coHostResponsibility: coHostResponsibility.current,
              coHost: coHost.current,
              eventType: eventType.current,
              startDirectMessage: startDirectMessage.current,
              directMessageDetails: directMessageDetails.current,
              socket: socket.current,
              getUpdatedAllParams: getAllParams,
            }}
          />
        );
      case 'messages':
        return (
          <MessagesModalComponent
            {...commonSidebarProps}
            backgroundColor={themedSurfaceColor}
            isMessagesModalVisible={isMessagesModalVisible}
            onMessagesClose={closeSidebar}
            messages={messages.current}
            eventType={eventType.current}
            member={member.current}
            islevel={islevel.current}
            coHostResponsibility={coHostResponsibility.current}
            coHost={coHost.current}
            startDirectMessage={startDirectMessage.current}
            directMessageDetails={directMessageDetails.current}
            updateStartDirectMessage={updateStartDirectMessage}
            updateDirectMessageDetails={updateDirectMessageDetails}
            showAlert={showAlert}
            roomName={roomName.current}
            socket={socket.current}
            chatSetting={chatSetting.current}
          />
        );
      case 'requests':
        return (
          <RequestsModalComponent
            {...commonSidebarProps}
            backgroundColor={themedSurfaceColor}
            isRequestsModalVisible={isRequestsModalVisible}
            onRequestClose={closeSidebar}
            requestCounter={requestCounter.current}
            onRequestFilterChange={onRequestFilterChange}
            updateRequestList={updateRequestList}
            requestList={filteredRequestList.current}
            roomName={roomName.current}
            socket={socket.current}
            parameters={{
              updateRequestCounter,
              updateRequestFilter,
              updateRequestList,
              getUpdatedAllParams,
            }}
          />
        );
      case 'waiting':
        return (
          <WaitingRoomModalComponent
            {...commonSidebarProps}
            backgroundColor={themedSurfaceColor}
            isWaitingModalVisible={isWaitingModalVisible}
            onWaitingRoomClose={closeSidebar}
            waitingRoomCounter={waitingRoomCounter.current}
            onWaitingRoomFilterChange={onWaitingRoomFilterChange}
            waitingRoomList={filteredWaitingRoomList.current}
            updateWaitingList={updateWaitingRoomList}
            roomName={roomName.current}
            socket={socket.current}
            parameters={{
              filteredWaitingRoomList: filteredWaitingRoomList.current,
              getUpdatedAllParams,
            }}
          />
        );
      case 'coHost':
        return (
          <CoHostModalComponent
            {...commonSidebarProps}
            backgroundColor={themedSurfaceColor}
            isCoHostModalVisible={isCoHostModalVisible}
            updateIsCoHostModalVisible={updateIsCoHostModalVisible}
            onCoHostClose={closeSidebar}
            coHostResponsibility={coHostResponsibility.current}
            participants={participants.current}
            currentCohost={coHost.current}
            roomName={roomName.current}
            showAlert={showAlert}
            updateCoHostResponsibility={updateCoHostResponsibility}
            updateCoHost={updateCoHost}
            socket={socket.current}
          />
        );
      case 'mediaSettings':
        return (
          <MediaSettingsModalComponent
            {...commonSidebarProps}
            backgroundColor={themedMenuColor}
            isMediaSettingsModalVisible={isMediaSettingsModalVisible}
            onMediaSettingsClose={closeSidebar}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
              // In the sidebar the background picker is its own surface, not a modal: open it there,
              // with Media Settings kept on the back stack.
              updateIsBackgroundModalVisible: (value: boolean) => {
                if (value) {
                  void openSidebarContent('background', true);
                } else {
                  updateIsBackgroundModalVisible(false);
                }
              },
            }}
          />
        );
      case 'displaySettings':
        return (
          <DisplaySettingsModalComponent
            {...commonSidebarProps}
            backgroundColor={themedSurfaceColor}
            isDisplaySettingsModalVisible={isDisplaySettingsModalVisible}
            onDisplaySettingsClose={closeSidebar}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />
        );
      case 'eventSettings':
        return (
          <EventSettingsModalComponent
            {...commonSidebarProps}
            backgroundColor={themedSurfaceColor}
            isEventSettingsModalVisible={isSettingsModalVisible}
            updateIsSettingsModalVisible={updateIsSettingsModalVisible}
            onEventSettingsClose={closeSidebar}
            audioSetting={audioSetting.current}
            videoSetting={videoSetting.current}
            screenshareSetting={screenshareSetting.current}
            chatSetting={chatSetting.current}
            updateAudioSetting={updateAudioSetting}
            updateVideoSetting={updateVideoSetting}
            updateScreenshareSetting={updateScreenshareSetting}
            updateChatSetting={updateChatSetting}
            roomName={roomName.current}
            socket={socket.current}
          />
        );
      case 'recording':
        return (
          <RecordingModalComponent
            {...commonSidebarProps}
            backgroundColor={themedSurfaceColor}
            isRecordingModalVisible={isRecordingModalVisible}
            onClose={closeSidebar}
            startRecording={startRecording}
            confirmRecording={confirmRecording}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />
        );
      case 'polls':
        return (
          <PollModalComponent
            {...commonSidebarProps}
            isPollModalVisible={isPollModalVisible}
            onClose={closeSidebar}
            member={member.current}
            islevel={islevel.current}
            polls={polls.current}
            poll={poll.current}
            socket={socket.current}
            roomName={roomName.current}
            showAlert={showAlert}
            updateIsPollModalVisible={updatePollSurfaceVisibility}
            handleCreatePoll={handleCreatePoll}
            handleEndPoll={handleEndPoll}
            handleVotePoll={handleVotePoll}
          />
        );
      case 'breakout':
        return (
          <BreakoutRoomsModalComponent
            {...commonSidebarProps}
            backgroundColor={themedSurfaceColor}
            isVisible={isBreakoutRoomsModalVisible}
            onBreakoutRoomsClose={closeSidebar}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />
        );
      case 'shareEvent':
        return (
          <ShareEventModalComponent
            {...commonSidebarProps}
            isShareEventModalVisible={isShareEventModalVisible}
            onShareEventClose={closeSidebar}
            roomName={roomName.current}
            islevel={islevel.current}
            adminPasscode={adminPasscode.current}
            eventType={eventType.current}
            localLink={localLink}
          />
        );
      case 'background':
        return (
          <BackgroundModalComponent
            {...commonSidebarProps}
            isBackgroundModalVisible={isBackgroundModalVisible}
            onBackgroundClose={closeSidebar}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />
        );
      case 'translation':
        return (
          <TranslationSettingsModalComponent
            {...commonSidebarProps}
            backgroundColor={themedSurfaceColor}
            isTranslationSettingsModalVisible={isTranslationSettingsModalVisible}
            onTranslationSettingsClose={closeSidebar}
            translationConfig={translationConfig.current}
            member={member.current}
            participants={participants.current}
            audioProducerId={audioProducer.current?.id ?? localAudioProducer.current?.id ?? null}
            mySpokenLanguage={mySpokenLanguage.current}
            mySpokenLanguageEnabled={mySpokenLanguageEnabled.current}
            myDefaultOutputLanguage={myDefaultOutputLanguage.current}
            myDefaultListenLanguage={listenerTranslationPreferences.current.globalLanguage}
            listenPreferences={new Map(
              Array.from(listenerTranslationPreferences.current.perSpeaker.entries())
                .filter(([, preference]) => Boolean(preference.language) && !preference.wantOriginal)
                .map(([speakerId, preference]) => [speakerId, preference.language as string])
            )}
            updateMySpokenLanguage={updateMySpokenLanguage}
            updateMySpokenLanguageEnabled={updateMySpokenLanguageEnabled}
            updateMyDefaultOutputLanguage={updateMyDefaultOutputLanguage}
            applyGlobalListenLanguage={setListenerGlobalPreference}
            applySpeakerListenPreference={setListenerPreferenceForSpeaker}
            clearSpeakerListenPreference={clearListenerPreferenceForSpeaker}
            showSubtitlesOnCards={showSubtitlesOnCards.current}
            updateShowSubtitlesOnCards={updateShowSubtitlesOnCards}
            roomName={roomName.current}
            socket={socket.current}
            showAlert={showAlert}
          />
        );
      case 'panelists':
        return (
          <PanelistsModalComponent
            {...commonSidebarProps}
            isPanelistsModalVisible={isPanelistsModalVisible}
            onPanelistsClose={closeSidebar}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />
        );
      case 'permissions':
        return (
          <PermissionsModalComponent
            {...commonSidebarProps}
            isPermissionsModalVisible={isPermissionsModalVisible}
            onPermissionsClose={closeSidebar}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />
        );
      case 'configureWhiteboard':
        return (
          <ConfigureWhiteboardModalComponent
            {...commonSidebarProps}
            isConfigureWhiteboardModalVisible={isConfigureWhiteboardModalVisible}
            onConfigureWhiteboardClose={closeSidebar}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />
        );
      case 'screenboard':
        return (
          <ScreenboardModalComponent
            {...commonSidebarProps}
            isScreenboardModalVisible={isScreenboardModalVisible}
            onScreenboardClose={closeSidebar}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />
        );
      default:
        return null;
    }
  };

  const renderNativeSidebar = () => {
    if (!shouldUseSidebar || activeSidebarContent === 'none') {
      return null;
    }

    const hasBackTarget = sidebarNavigationStack.length > 0;
    const panelBorderColor = isDarkMode
      ? 'rgba(148,163,184,0.28)'
      : 'rgba(71,85,105,0.18)';

    return (
      <View
        style={[
          nativeSidebarStyles.panel,
          shouldAttachSidebar
            ? nativeSidebarStyles.inlineAttachedPanel
            : nativeSidebarStyles.detachedPanel,
          {
            width: sidebarPanelWidth,
            bottom:
              !shouldAttachSidebar && measuredControlBarHeightPx > 0
                ? measuredControlBarHeightPx + 16
                : undefined,
            // Inline attached mode: explicitly cap panel height to exclude the
            // SubAspect control bar so content is never obscured behind it.
            ...(shouldAttachSidebar && measuredControlBarHeightPx > 0
              ? {
                  height:
                    (look ? windowHeight : Dimensions.get('window').height) - measuredControlBarHeightPx,
                  maxHeight:
                    (look ? windowHeight : Dimensions.get('window').height) - measuredControlBarHeightPx,
                }
              : {}),
            backgroundColor: themedSurfaceColor,
            borderColor: panelBorderColor,
            borderLeftColor: panelBorderColor,
          },
          // On a phone a panel takes the whole stage; the buttons stay in reach below it.
          look && !shouldAttachSidebar && windowWidth < 600
            ? { width: windowWidth, top: 0, right: 0, bottom: eventType.current === 'webinar' || eventType.current === 'conference' ? measuredControlBarHeightPx : 0, borderRadius: 0, borderWidth: 0, backgroundColor: themedPageColor }
            : null,
        ]}
      >
        {hasBackTarget && (
          <View
            style={[
              nativeSidebarStyles.header,
              {
                borderBottomColor: isDarkMode
                  ? 'rgba(148,163,184,0.22)'
                  : 'rgba(71,85,105,0.16)',
              },
            ]}
          >
            <Pressable
              onPress={sidebarNavigateBack}
              style={nativeSidebarStyles.headerButton}
              accessibilityRole="button"
              accessibilityLabel="Back to Menu"
            >
              <FontAwesome5
                name="arrow-left"
                size={14}
                color={isDarkMode ? '#f8fafc' : '#0f172a'}
              />
              <Text
                style={[
                  nativeSidebarStyles.headerButtonText,
                  { color: isDarkMode ? '#f8fafc' : '#0f172a' },
                ]}
              >
                Back to Menu
              </Text>
            </Pressable>
            <Pressable
              onPress={closeSidebar}
              style={nativeSidebarStyles.iconButton}
              accessibilityRole="button"
              accessibilityLabel="Close sidebar"
            >
              <FontAwesome5
                name="times"
                size={14}
                color={isDarkMode ? '#cbd5e1' : '#475569'}
              />
            </Pressable>
          </View>
        )}
        <View style={nativeSidebarStyles.body}>{look ? <KeyboardSpace>{renderSidebarContent()}</KeyboardSpace> : renderSidebarContent()}</View>
      </View>
    );
  };

  const handleControlStripLayout = React.useCallback((event: any) => {
    const rawHeight = Math.ceil(event?.nativeEvent?.layout?.height ?? 0);
    const minimumHeight = showButtonLabels ? 58 : 40;
    const nextHeight = Math.max(rawHeight, minimumHeight);

    if (nextHeight <= 0) {
      return;
    }

    setMeasuredControlBarHeightPx((current) =>
      current === nextHeight ? current : nextHeight,
    );
  }, [showButtonLabels]);

  const computeDimensionsMethod = ({
    containerWidthFraction = 1,
    containerHeightFraction = 1,
    mainSize,
    doStack = true,
    defaultFraction,
  }: {
    containerWidthFraction?: number;
    containerHeightFraction?: number;
    mainSize: number;
    doStack?: boolean;
    defaultFraction: number;
  }): ComponentSizes => {
    //const marginTop = Platform.OS === 'ios' ? 0 : Constants.statusBarHeight;
    const parentWidth = windowWidth * containerWidthFraction;
    const parentHeight =
      windowHeight *
      containerHeightFraction *
      defaultFraction; // - marginTop;

    let isWideScreen_ = parentWidth > 768;
    if (!isWideScreen_ && parentWidth > 1.5 * parentHeight) {
      isWideScreen_ = true;
    }

    updateIsWideScreen(isWideScreen_);

    const computeDimensions = (): ComponentSizes => {
      if (doStack) {
        return isWideScreen_
          ? {
              mainHeight: parentHeight,
              otherHeight: parentHeight,
              mainWidth: Math.floor((mainSize / 100) * parentWidth),
              otherWidth: Math.floor(((100 - mainSize) / 100) * parentWidth),
            }
          : {
              mainHeight: Math.floor((mainSize / 100) * parentHeight),
              otherHeight: Math.floor(((100 - mainSize) / 100) * parentHeight),
              mainWidth: parentWidth,
              otherWidth: parentWidth,
            };
      } else {
        return {
          mainHeight: parentHeight,
          otherHeight: parentHeight,
          mainWidth: parentWidth,
          otherWidth: parentWidth,
        };
      }
    };

    return computeDimensions();
  };

  const handleResize = async () => {
    let fraction = 0.0;
    const controlBarHeightPx =
      measuredControlBarHeightPx > 0
        ? measuredControlBarHeightPx
        : showButtonLabels
        ? 58
        : 40;

    if (eventType.current === 'webinar' || eventType.current === 'conference') {
      const currentHeight = windowHeight;
      fraction = Number((controlBarHeightPx / currentHeight).toFixed(3));
      if (fraction !== controlHeight) {
        updateControlHeight(fraction);
      }
    } else {
      // Set default control button height for portrait mode or other event types
      const currentHeight = windowHeight;
      fraction = Number((controlBarHeightPx / currentHeight).toFixed(3));
      if (fraction !== controlHeight) {
        updateControlHeight(fraction);
      }
    }

    let effectiveMainHeightWidth = mainHeightWidth;
    const screenFlowActive =
      shared.current ||
      shareScreenStarted.current ||
      (whiteboardStarted.current && !whiteboardEnded.current);

    if (screenFlowActive) {
      effectiveMainHeightWidth = 84;
      updateMainHeightWidth(84);
    }

    const { mainHeight, otherHeight, mainWidth, otherWidth } =
      computeDimensionsMethod({
        containerWidthFraction: mainContentWidthFraction,
        containerHeightFraction: 1,
        mainSize: effectiveMainHeightWidth,
        doStack: true,
        defaultFraction:
          eventType.current === 'webinar' || eventType.current === 'conference'
            ? 1 - fraction
            : 1,
      });

    // Use the computed dimensions as needed
    updateComponentSizes({
      mainHeight,
      otherHeight,
      mainWidth,
      otherWidth,
    });

    const orientation = checkOrientation();
    if (orientation === 'portrait') {
      if (!isWideScreen.current) {
        if (screenFlowActive) {
          updateScreenForceFullDisplay(true);
        }
      }
    }

    //updates the main grid view
    await prepopulateUserMedia({
      name: hostLabel.current,
      parameters: { ...getAllParams(), ...mediaSFUFunctions() },
    });

    //updates the mini grid view
    await onScreenChanges({
      changed: true,
      parameters: { ...getAllParams(), ...mediaSFUFunctions() },
    });
  };

  const onResize = async () => {
    await handleResize();
  };

  const getMediaDevicesList = async (kind: 'videoinput' | 'audioinput') => {
    //get the list of available media devices
    try {
      const devices = (await mediaDevices.enumerateDevices()) as MediaDeviceInfo[];

      let filtered = devices.filter((device: MediaDeviceInfo) => device.kind === kind);

      return filtered;
    } catch {
      return [];
    }
  };

  const getParticipantMedia = async (
    idOrOptions:
      | string
      | { id?: string; name?: string; kind?: 'video' | 'audio' } = '',
    nameArg: string = '',
    kindArg: 'video' | 'audio' = 'video',
  ): Promise<MediaStream | null> => {
    // Resolve a participant's media stream by participant id, participant name,
    // or a producer id. Accepts both the positional (id, name, kind) form and
    // the documented object form so every MediaSFU component behaves the same.
    try {
      const options =
        typeof idOrOptions === 'object' && idOrOptions !== null
          ? idOrOptions
          : { id: idOrOptions, name: nameArg, kind: kindArg };
      const id = options.id || '';
      const name = options.name || '';
      const kind = options.kind || 'video';

      const participantsRef = participants.current || [];
      const streams = (
        kind === 'video' ? allVideoStreams.current : allAudioStreams.current
      ) as (Participant | Stream)[] | undefined;
      if (!streams || streams.length === 0) {
        return null;
      }

      let participant = id
        ? participantsRef.find((part: Participant) => part.id === id)
        : undefined;
      if (!participant && name) {
        participant = participantsRef.find(
          (part: Participant) => part.name === name,
        );
      }

      // allVideoStreams / allAudioStreams are keyed by producerId only. A
      // participant's `id` is its membership id and never matches, so the
      // producer reference has to come from videoID / audioID.
      const producerId = participant
        ? kind === 'video'
          ? participant.videoID
          : participant.audioID
        : '';
      if (producerId) {
        const match = streams.find(
          (stream: Participant | Stream) => stream.producerId === producerId,
        );
        if (match && match.stream) {
          return match.stream;
        }
      }

      // A caller that already holds a producer id may pass it directly as `id`.
      if (id) {
        const direct = streams.find(
          (stream: Participant | Stream) => stream.producerId === id,
        );
        if (direct && direct.stream) {
          return direct.stream;
        }
      }

      return null;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    // Add event listener for dimension changes (window resize)
    const subscribe = Dimensions.addEventListener('change', onResize);

    // Clean up the event listener when the component unmounts
    return () => {
      subscribe.remove();
    };
  }, [onResize]);

  useEffect(() => {
    handleResize();
  }, [
    attachedSidebarVisible,
    mainContentWidthFraction,
    measuredControlBarHeightPx,
    showButtonLabels,
  ]);

  useEffect(() => {
    //listen to changes in dimensions and update the main video size accordingly

    if (!lock_screen && !shared) {
      prepopulateUserMedia({
        name: hostLabel.current,
        parameters: { ...getAllParams(), ...mediaSFUFunctions() },
      });
    } else {
      if (!first_round) {
        prepopulateUserMedia({
          name: hostLabel.current,
          parameters: { ...getAllParams(), ...mediaSFUFunctions() },
        });
      }
    }
  }, [mainHeightWidth]);

  useEffect(() => {
    if (screenShareActive || whiteboardActive || shared.current || shareScreenStarted.current) {
      updateMainHeightWidth(84);
    }
  }, [screenShareActive, whiteboardActive]);

  useEffect(() => {
    if (!validated) {
      return;
    }

    prepopulateUserMedia({
      name: hostLabel.current,
      parameters: { ...getAllParams(), ...mediaSFUFunctions() },
    });
    onScreenChanges({
      changed: true,
      parameters: { ...getAllParams(), ...mediaSFUFunctions() },
    });
  }, [isDarkMode]);

  useEffect(() => {
    if (!validated) {
      return;
    }

    if (componentSizes.current.otherWidth <= 0 || componentSizes.current.otherHeight <= 0) {
      return;
    }

    prepopulateUserMedia({
      name: hostLabel.current,
      parameters: { ...getAllParams(), ...mediaSFUFunctions() },
    });
    onScreenChanges({
      changed: true,
      parameters: { ...getAllParams(), ...mediaSFUFunctions() },
    });
  }, [componentSizesVersion]);

  async function join_Room({
    socket,
    roomName,
    islevel,
    member,
    sec,
    apiUserName,
    isLocal = false,
  }: {
    socket: Socket;
    roomName: string;
    islevel: string;
    member: string;
    sec: string;
    apiUserName: string;
    isLocal?: boolean;
  }): Promise<void> {
    //join room and get data from server

    let data: ResponseJoinRoom | null;

    if (!isLocal) {
      data = await joinRoom({
        socket,
        roomName,
        islevel,
        member,
        sec,
        apiUserName,
      });
    } else {
      const localData: ResponseJoinLocalRoom = await joinLocalRoom({
        socket,
        roomName,
        islevel,
        member,
        sec,
        apiUserName,
        parameters: {
          imgSrc,
          showAlert,
          updateIsLoadingModalVisible,
          connectSocket,
          connectLocalSocket,
          updateSocket,
          updateLocalSocket,
          updateValidated,
          updateApiUserName,
          updateApiToken,
          updateLink,
          updateRoomName,
          updateMember,
        },
        checkConnect:
          localLink.length > 0 &&
          connectMediaSFU === true &&
          !link.current.includes('mediasfu.com'),
        localLink,
        joinMediaSFURoom,
      });

      data = await createResponseJoinRoom({ localRoom: localData });
    }

    async function updateAndComplete(data: ResponseJoinRoom) {
      //update room parameters
      try {
        // check if roomRecvIPs is not empty
        if (
          !data.roomRecvIPs ||
          (data.roomRecvIPs && data.roomRecvIPs.length === 0)
        ) {
          data.roomRecvIPs = ['none'];
          if (
            link.current !== '' &&
            link.current.includes('mediasfu.com') &&
            !isLocal
          ) {
            // Community Edition Only
            await receiveAllPipedTransports({
              community: true,
              nsock: getUpdatedAllParams().socket,
              parameters: { ...getAllParams(), ...mediaSFUFunctions() },
            });
          }
        }
        try {
          updateRoomParametersClient({
            simulcastOff,
            roomCapacity: roomCapacity ?? (noUIPreJoinOptions && 'capacity' in noUIPreJoinOptions ? noUIPreJoinOptions.capacity : undefined),
            parameters: {
              ...getAllParams(),
              ...mediaSFUFunctions(),
              data: data,
            },
          });
        } catch {
          // Handle error
        }

        if (data.isHost) {
          updateIslevel('2');
        } else {
          // issue with isHost for local room
          if (islevel !== '2') {
            updateIslevel('1');
          }
        }

        if (data.secureCode && data.secureCode !== '') {
          updateAdminPasscode(data.secureCode);
        }

        if (data.rtpCapabilities) {
          try {
            let device_ = await createDeviceClient({
              rtpCapabilities: data.rtpCapabilities,
            });

            if (device_) {
              updateDevice(device_);
            }
          } catch (error) {
            console.log('error Device', error);
          }
        }
      } catch (error) {
        console.log('error updateRoomParametersClient', error);
      }
    }

    if (data && data.success) {
      if (
        link.current !== '' &&
        link.current!.includes('mediasfu.com') &&
        isLocal
      ) {
        roomData.current = data;
        return;
      } else if (
        link.current !== '' &&
        link.current!.includes('mediasfu.com') &&
        !isLocal
      ) {
        //update roomData
        if (roomData.current) {
          // updating only the recording and meeting room parameters
          roomData.current!.recordingParams = data.recordingParams;
          roomData.current!.meetingRoomParams = data.meetingRoomParams;
        } else {
          roomData.current = data;
        }
      } else {
        //update roomData
        roomData.current = data;
        if (!link.current!.includes('mediasfu.com')) {
          roomData.current!.meetingRoomParams = data.meetingRoomParams;
        }
      }

      await updateAndComplete(data);
    } else {
      if (
        link.current !== '' &&
        link.current!.includes('mediasfu.com') &&
        !isLocal
      ) {
        // join local room only
        if (!roomData.current) {
          if (failJoin(data?.reason)) return;
          updateIsLoadingModalVisible(false);
          showAlert?.({
            message: data?.reason || 'Unable to complete room setup.',
            type: 'danger',
            duration: 3000,
          });
          return;
        }

        await updateAndComplete(roomData.current);
        return;
      }

      //might be a wrong room name or room is full or other error; check reason in data object if available
      // updateValidated(false);
      if (failJoin(data?.reason)) return;
      try {
        if (showAlert) {
          showAlert({ message: data!.reason!, type: 'danger', duration: 3000 });
        }
      } catch {
        // Handle error
      }
    }
  }

  async function disconnectAllSockets(
    consume_sockets: ConsumeSocket[],
  ): Promise<void> {
    //function to disconnect all sockets consuming media (consume_sockets)

    for (const socket of consume_sockets) {
      try {
        const ip = Object.keys(socket)[0];

        // Assuming each socket has a disconnect method
        socket[ip].disconnect();
      } catch (error) {
        console.log(
          `Error disconnecting socket with IP: ${Object.keys(socket)[0]}`,
          error,
        );
      }
    }
  }

  async function closeAndReset() {
    //close and clean up all sockets, modals,... and reset all states to initial values

    updateIsMessagesModalVisible(false);
    updateIsPanelistsModalVisible(false);
    updateIsPermissionsModalVisible(false);
    updateIsParticipantsModalVisible(false);
    updateIsWaitingModalVisible(false);
    updateIsRequestsModalVisible(false);
    updateIsCoHostModalVisible(false);
    updateIsSettingsModalVisible(false);
    updateIsDisplaySettingsModalVisible(false);
    updateIsMediaSettingsModalVisible(false);
    updateIsMenuModalVisible(false);
    updateIsShareEventModalVisible(false);
    updateIsConfirmExitModalVisible(false);
    await disconnectAllSockets(consume_sockets.current);
    await updateStatesToInitialValues();
    updateMeetingProgressTime('00:00:00');
    updateMeetingElapsedTime(0);
    updateRecordingProgressTime('00:00:00');
    updateRecordElapsedTime(0);
    updateShowRecordButtons(false);

    updateIsConfigureWhiteboardModalVisible(false);
    updateIsWhiteboardModalVisible(false);
    updateIsMenuModalVisible(false);
    updateIsRecordingModalVisible(false);
    updateIsPollModalVisible(false);
    updateIsBreakoutRoomsModalVisible(false);
    updateIsBackgroundModalVisible(false);
    updateIsLoadingModalVisible(false);
    updateIsConfirmHereModalVisible(false);
    updateIsTranslationSettingsModalVisible(false);
    updateTranslationSupported(false);
    updateTranslationConfig(null);
    updateMySpokenLanguage('en');
    updateMySpokenLanguageEnabled(false);
    updateMyDefaultOutputLanguage(null);
    updateListenPreferences(() => new Map());
    updateListenerTranslationPreferences({
      perSpeaker: new Map(),
      globalLanguage: null,
    });
    updateListenerTranslationOverrides(new Map());
    updateTranslationProducerMap(() => ({}));
    activeTranslationProducerIds.current.clear();
    availableTranslationChannels.current = {};
    participantTranslationStates.current = new Map();
    setTranslationStreams([]);
    translationTranscripts.current = [];
    setTranslationUiVersion((current) => current + 1);
    speakerTranslationStates.current = new Map();

    setTimeout(async function () {
      updateValidated(false);
    }, 500);
  }

  async function connect_Socket(
    apiUserName: string,
    token: string,
    skipSockets: boolean = false,
  ): Promise<Socket | null> {
    //connect socket and attach events listeners to socket
    //Refer to https://www.mediasfu.com/documentation for full documentation of each event and its parameters as well uasage
    const socketDefault = socket.current;
    const socketAlt =
      connectMediaSFU && localSocket.current && localSocket.current.id
        ? localSocket.current
        : socketDefault;

    if (socketDefault.id) {
      if (!skipSockets) {
        // participant-rejoin-v1: another device of this participant (or this app opened again) took over. Say so and
        // never rejoin on our own; "Use this one" reconnects with the credentials this connection used.
        socketDefault.on('session-replaced', async (data: SessionReplacedData) => {
          const rejoinRoom = apiUserName;
          const rejoinToken = token;
          const rejoinLink = link.current;
          const rejoinMember = member.current;
          await sessionReplaced({
            data,
            showAlert,
            useThisOne: () => {
              rejoinWithCredentials({
                apiUserName: rejoinRoom,
                apiToken: rejoinToken,
                link: rejoinLink,
                userName: rejoinMember,
                parameters: {
                  imgSrc,
                  showAlert,
                  updateIsLoadingModalVisible,
                  connectSocket,
                  connectLocalSocket,
                  updateSocket,
                  updateLocalSocket,
                  updateValidated,
                  updateApiUserName,
                  updateApiToken,
                  updateLink,
                  updateRoomName,
                  updateMember,
                },
              }).catch((): void => undefined);
            },
          });
        });

        socketDefault.on('disconnect', async (reason?: string) => {
          await disconnect({
            // Left, or ended by the host: the app was told by onRoomEnded. A lost connection still gets the message.
            showAlert: onRoomEndedRef.current && reason?.startsWith('io ') ? undefined : showAlert,
            redirectURL: redirectURL.current,
            onWeb: true,
            updateValidated,
          });
          if (videoAlreadyOn.current) {
            await clickVideo({
              parameters: {
                ...getAllParams(),
                ...mediaSFUFunctions(),
              },
            });
          }
          if (audioAlreadyOn.current) {
            await clickAudio({
              parameters: {
                ...getAllParams(),
                ...mediaSFUFunctions(),
              },
            });
          }

          await closeAndReset();
        });

        socketDefault.on('allMembers', async (membersData: AllMembersData) => {
          if (membersData) {
            await allMembers({
              apiUserName: apiUserName,
              apiKey: '', //not recommended - use token instead. Use for testing/development only
              apiToken: token,
              members: membersData.members,
              requestss: membersData.requests
                ? membersData.requests
                : requestList.current, //attend
              coHoste: membersData.coHost ? membersData.coHost : coHost.current, //attend
              coHostRes: membersData.coHostResponsibilities
                ? membersData.coHostResponsibilities
                : coHostResponsibility.current, //attend
              parameters: { ...getAllParams(), ...mediaSFUFunctions() },
              consume_sockets: consume_sockets.current,
            });
          }
        });

        socketDefault.on(
          'allMembersRest',
          async (membersData: AllMembersRestData) => {
            if (membersData) {
              await allMembersRest({
                apiUserName: apiUserName,
                apiKey: '', //not recommended - use token instead. Use for testing/development only
                members: membersData.members,
                apiToken: token,
                settings: membersData.settings,
                coHoste: membersData.coHost
                  ? membersData.coHost
                  : coHost.current, //attend
                coHostRes: membersData.coHostResponsibilities
                  ? membersData.coHostResponsibilities
                  : coHostResponsibility.current, //attend
                parameters: { ...getAllParams(), ...mediaSFUFunctions() },
                consume_sockets: consume_sockets.current,
              });
            }
          },
        );

        socketDefault.on('userWaiting', async ({ name }: { name: string }) => {
          await userWaiting({
            name,
            showAlert,
            totalReqWait: totalReqWait.current,
            updateTotalReqWait,
          });
        });

        socketDefault.on('personJoined', async ({ name, displayName }: { name: string; displayName?: string }) => {
          await personJoined({
            // The notice only displays this name, so the readable label (displayName) rides in it.
            name: displayName || participants.current.find((p) => p.name === name)?.displayName || name,
            showAlert,
          });
        });

        socketDefault.on(
          'allWaitingRoomMembers',
          async (waiting_data: AllWaitingRoomMembersData) => {
            await allWaitingRoomMembers({
              waitingParticipants: waiting_data.waitingParticipants
                ? waiting_data.waitingParticipants
                : waiting_data.waitingParticipantss
                ? waiting_data.waitingParticipantss
                : waitingRoomList.current, //attend
              updateTotalReqWait,
              updateWaitingRoomList,
            });
          },
        );

        socketDefault.on('ban', async ({ name }: { name: string }) => {
          await banParticipant({
            name,
            parameters: { ...getAllParams(), ...mediaSFUFunctions() },
          });
        });

        socketDefault.on(
          'updatedCoHost',
          async (cohost_data: UpdatedCoHostData) => {
            // let { coHost, coHostResponsibilities } = cohost_data;
            await updatedCoHost({
              coHost: cohost_data.coHost ? cohost_data.coHost : coHost.current, //attend
              coHostResponsibility: cohost_data.coHostResponsibilities
                ? cohost_data.coHostResponsibilities
                : coHostResponsibility.current, //attend
              youAreCoHost: youAreCoHost.current,
              updateCoHost,
              updateCoHostResponsibility,
              updateYouAreCoHost,
              showAlert,
              eventType: eventType.current,
              islevel: islevel.current,
              member: member.current,
            });
          },
        );

        socketDefault.on(
          'participantRequested',
          async ({ userRequest }: { userRequest: Request }) => {
            await participantRequested({
              userRequest,
              requestList: requestList.current,
              waitingRoomList: waitingRoomList.current,
              updateTotalReqWait,
              updateRequestList,
            });
          },
        );

        socketDefault.on(
          'screenProducerId',
          async ({ producerId }: { producerId: string }) => {
            screenProducerId({
              producerId,
              screenId: screenId.current,
              membersReceived: membersReceived.current,
              shareScreenStarted: shareScreenStarted.current,
              deferScreenReceived: deferScreenReceived.current,
              participants: participants.current,
              updateScreenId,
              updateShareScreenStarted,
              updateDeferScreenReceived,
            });
          },
        );

        socketDefault.on(
          'updateMediaSettings',
          async ({ settings }: { settings: Settings }) => {
            updateMediaSettings({
              settings,
              updateAudioSetting,
              updateVideoSetting,
              updateScreenshareSetting,
              updateChatSetting,
            });
          },
        );

        socketDefault.on('panelistsUpdated', async (data: any) => {
          await panelistsUpdated({
            data,
            updatePanelists,
          });
        });

        socketDefault.on('panelistFocusChanged', async (data: any) => {
          await panelistFocusChanged({
            data,
            updatePanelistsFocused,
            updateMuteOthersMic,
            updateMuteOthersCamera,
            updatePanelists,
            currentPanelistsFocused: panelistsFocused.current,
            currentPanelists: panelists.current,
            onScreenChanges: async () =>
              onScreenChanges({
                parameters: {
                  ...getAllParams(),
                  ...mediaSFUFunctions(),
                },
              }),
          });
        });

        socketDefault.on('addedAsPanelist', async (data: any) => {
          await addedAsPanelist({ data, showAlert });
        });

        socketDefault.on('removedFromPanelists', async (data: any) => {
          await removedFromPanelists({ data, showAlert });
        });

        socketDefault.on('controlMedia', async (data: any) => {
          await controlPanelistMedia({
            data,
            showAlert,
            clickAudio: () => {
              clickAudio({ parameters: { ...getAllParams(), ...mediaSFUFunctions() } });
            },
            clickVideo: () => {
              clickVideo({ parameters: { ...getAllParams(), ...mediaSFUFunctions() } });
            },
            audioAlreadyOn: audioAlreadyOn.current,
            videoAlreadyOn: videoAlreadyOn.current,
          });
        });

        socketDefault.on('permissionUpdated', async (data: any) => {
          await permissionUpdated({
            data,
            showAlert,
            updateIslevel,
          });
        });

        socketDefault.on('permissionConfigUpdated', async (data: any) => {
          await permissionConfigUpdated({
            data,
            updatePermissionConfig,
          });
        });

        socketDefault.on(
          'translation:roomConfig',
          async (data: { config: TranslationRoomConfig }) => {
            await translationRoomConfig({
              data,
              updateTranslationConfig,
              updateTranslationSupported,
            });
          },
        );

        socketDefault.on(
          'translation:configUpdated',
          async (data: { config: TranslationRoomConfig }) => {
            await translationConfigUpdated({
              data,
              updateTranslationConfig,
            });
          },
        );

        socketDefault.on(
          'translation:languageSet',
          async (data: {
            success: boolean;
            language: string;
            enabled: boolean;
            error?: string;
          }) => {
            await translationLanguageSet({
              data,
              updateMySpokenLanguage,
              updateMySpokenLanguageEnabled,
              showAlert,
            });
          },
        );

        socketDefault.on('translation:subscribed', async (data: any) => {
          await translationSubscribed({
            data,
            updateListenPreferences,
            updateTranslationProducerMap,
            startConsumingTranslation:
              data?.producerId && data?.speakerId
                ? async (producerId: string, speakerId: string, language: string) => {
                    await startConsumingTranslation(
                      producerId,
                      speakerId,
                      language,
                      data?.originalProducerId,
                      socketDefault,
                    );
                  }
                : undefined,
          });
        });

        socketDefault.on('translation:unsubscribed', async (data: any) => {
          const translationSwitchParams = getTranslationSwitchParams();

          await translationUnsubscribed({
            data,
            updateListenPreferences,
            stopConsumingTranslation: async (speakerId: string, language: string) => {
              const originalProducerId = await stopConsumingTranslation({
                speakerId,
                language,
                translationProducerMap: translationProducerMap.current,
                parameters: translationSwitchParams,
              });

              if (originalProducerId) {
                await resumeOriginalProducer({
                  originalProducerId,
                  speakerId,
                  parameters: translationSwitchParams,
                });
              }
            },
          });
        });

        socketDefault.on('translation:producerReady', async (data: any) => {
          const translationSwitchParams = getTranslationSwitchParams();

          await translationProducerReady({
            data,
            updateTranslationProducerMap,
            pauseOriginalProducer: async (originalProducerId: string) => {
              await pauseOriginalProducer({
                originalProducerId,
                speakerId: data?.speakerId,
                parameters: translationSwitchParams,
              });
            },
          });
        });

        socketDefault.on('translation:producerClosed', async (data: any) => {
          const translationSwitchParams = getTranslationSwitchParams();

          await translationProducerClosed({
            data,
            updateTranslationProducerMap,
            stopConsumingTranslation: async (producerId: string) => {
              const transport = consumerTransports.current.find(
                (item) => item.producerId === producerId,
              );

              if (!transport) return;

              transport.socket_?.emit(
                'consumer-close',
                { serverConsumerId: transport.serverConsumerTransportId },
                () => {
                  // acknowledged
                },
              );

              transport.consumer?.close();

              updateConsumerTransports(
                consumerTransports.current.filter(
                  (item) => item.producerId !== producerId,
                ),
              );
            },
            resumeOriginalProducer: async (speakerId: string) => {
              const speakerState = speakerTranslationStates.current.get(speakerId);
              if (!speakerState?.originalProducerId) return;

              await resumeOriginalProducer({
                originalProducerId: speakerState.originalProducerId,
                speakerId,
                parameters: translationSwitchParams,
              });
            },
          });
        });

        socketDefault.on('translation:channelsAvailable', async (data: any) => {
          await translationChannelsAvailable({
            data,
            updateAvailableTranslationChannels,
          });
        });

        socketDefault.on('translation:memberState', async (data: any) => {
          await translationMemberState({
            data,
            updateParticipantTranslationState,
          });
        });

        socketDefault.on('translation:error', async (data: any) => {
          await translationError({
            data,
            showAlert,
          });
        });

        socketDefault.on('translation:transcript', async (data: any) => {
          await translationTranscript({
            data,
            updateTranscripts,
          });
        });

        socketDefault.on('translation:speakerOutputChanged', async (data: any) => {
          const translationSwitchParams = getTranslationSwitchParams();

          await translationSpeakerOutputChanged({
            data,
            pauseOriginalProducer: async (
              originalProducerId: string,
              speakerId: string,
            ) => {
              // Until its translated voice is here, the original keeps playing.
              if (!translatedVoiceOf(originalProducerId, getAllParams())) return;
              await pauseOriginalProducer({
                originalProducerId,
                speakerId,
                parameters: translationSwitchParams,
              });
            },
            resumeOriginalProducer: async (
              originalProducerId: string,
              speakerId: string,
            ) => {
              await resumeOriginalProducer({
                originalProducerId,
                speakerId,
                parameters: translationSwitchParams,
              });
            },
            stopConsumingTranslationForSpeaker: async (speakerId: string) => {
              const mappings = Object.entries(translationProducerMap.current).filter(
                ([originalProducerId]) => {
                  const state = speakerTranslationStates.current.get(speakerId);
                  return state?.originalProducerId === originalProducerId;
                },
              );

              for (const [originalProducerId, langMap] of mappings) {
                const languages = Object.keys(langMap || {});
                Object.values(langMap || {}).forEach((translationProducerId) => {
                  activeTranslationProducerIds.current.delete(translationProducerId);
                  removeTranslationStream(translationProducerId);
                });

                for (const language of languages) {
                  await stopConsumingTranslation({
                    speakerId,
                    language,
                    translationProducerMap: translationProducerMap.current,
                    parameters: translationSwitchParams,
                  });
                }

                updateTranslationProducerMap((prev) => {
                  const next = { ...prev };
                  delete next[originalProducerId];
                  return next;
                });
              }
            },
            updateSpeakerTranslationState,
            showAlert,
            listenerOverride:
              listenerTranslationOverrides.current.get(data?.speakerId) || null,
          });
        });

        socketDefault.on(
          'translation:speakerDisabled',
          async (data: { speakerId: string; speakerName?: string }) => {
            const translationSwitchParams = getTranslationSwitchParams();
            const state = speakerTranslationStates.current.get(data.speakerId);
            const originalProducerId = state?.originalProducerId;

            if (!originalProducerId) return;

            for (const language of Object.keys(translationProducerMap.current[originalProducerId] || {})) {
              await stopConsumingTranslation({
                speakerId: data.speakerId,
                language,
                translationProducerMap: { [originalProducerId]: translationProducerMap.current[originalProducerId] },
                parameters: translationSwitchParams,
              });
            }

            await resumeOriginalProducer({
              originalProducerId,
              speakerId: data.speakerId,
              parameters: translationSwitchParams,
            });

            updateSpeakerTranslationState(data.speakerId, null, originalProducerId);
            Object.values(translationProducerMap.current[originalProducerId] || {}).forEach(
              (translationProducerId) => {
                activeTranslationProducerIds.current.delete(translationProducerId);
                removeTranslationStream(translationProducerId);
              },
            );
            updateTranslationProducerMap((prev) => {
              const next = { ...prev };
              delete next[originalProducerId];
              return next;
            });
          },
        );

        socketDefault.on(
          'producer-media-paused',
          async ({
            producerId,
            kind,
            name,
          }: {
            producerId: string;
            kind: 'audio';
            name: string;
          }) => {
            await producerMediaPaused({
              producerId,
              kind,
              name,
              parameters: { ...getAllParams(), ...mediaSFUFunctions() },
            });
          },
        );

        socketDefault.on(
          'producer-media-resumed',
          async ({ kind, name }: { kind: 'audio'; name: string }) => {
            await producerMediaResumed({
              kind,
              name,
              parameters: { ...getAllParams(), ...mediaSFUFunctions() },
            });
          },
        );

        socketDefault.on(
          'producer-media-closed',
          async ({
            producerId,
            kind,
          }: {
            producerId: string;
            kind: 'video' | 'audio' | 'screenshare' | 'screen';
          }) => {
            if (producerId && kind) {
              await producerMediaClosed({
                producerId,
                kind,
                parameters: { ...getAllParams(), ...mediaSFUFunctions() },
              });
            }
          },
        );

        socketDefault.on(
          'controlMediaHost',
          async ({
            type,
          }: {
            type: 'video' | 'audio' | 'screenshare' | 'chat' | 'all';
          }) => {
            await controlMediaHost({
              type,
              parameters: { ...getAllParams(), ...mediaSFUFunctions() },
            });
          },
        );

        socketDefault.on('meetingEnded', async function () {
          await meetingEnded({
            showAlert,
            redirectURL: redirectURL.current,
            onWeb: true,
            eventType: eventType.current,
            updateValidated,
          });

          if (videoAlreadyOn.current) {
            await clickVideo({
              parameters: {
                ...getAllParams(),
                ...mediaSFUFunctions(),
              },
            });
          }
          if (audioAlreadyOn.current) {
            await clickAudio({
              parameters: {
                ...getAllParams(),
                ...mediaSFUFunctions(),
              },
            });
          }

          await closeAndReset();
        });

        socketDefault.on('disconnectUserSelf', async function () {
          await disconnectUserSelf({
            socket: socketDefault,
            member: member.current,
            roomName: roomName.current,
          });
        });

        socketDefault.on(
          'receiveMessage',
          async ({ message }: { message: Message }) => {
            await receiveMessage({
              message,
              messages: messages.current,
              participantsAll: participants.current,
              member: member.current,
              eventType: eventType.current,
              islevel: islevel.current,
              coHost: coHost.current,
              updateMessages,
              updateShowMessagesBadge,
            });
          },
        );

        socketDefault.on(
          'meetingTimeRemaining',
          async ({ timeRemaining, reason }: { timeRemaining: number; reason?: string }) => {
            await meetingTimeRemaining({
              timeRemaining,
              reason,
              showAlert,
              eventType: eventType.current,
            });
          },
        );

        socketDefault.on('meetingStillThere', async () => {
          await meetingStillThere({
            updateIsConfirmHereModalVisible,
          });
        });

        socketDefault.on(
          'updateConsumingDomains',
          async ({ domains, alt_domains }: UpdateConsumingDomainsData) => {
            await updateConsumingDomains({
              domains,
              alt_domains,
              apiUserName,
              apiKey: '', //not recommended - use token instead. Use for testing/development only
              apiToken: token,
              parameters: { ...getAllParams(), ...mediaSFUFunctions() },
            });
          },
        );

        socketDefault.on(
          'hostRequestResponse',
          ({ requestResponse }: HostRequestResponseData) => {
            hostRequestResponse({
              requestResponse,
              showAlert,
              requestList: requestList.current,
              updateRequestList,
              updateMicAction,
              updateVideoAction,
              updateScreenAction,
              updateChatAction,
              updateAudioRequestState,
              updateVideoRequestState,
              updateScreenRequestState,
              updateChatRequestState,
              updateAudioRequestTime,
              updateVideoRequestTime,
              updateScreenRequestTime,
              updateChatRequestTime,
              updateRequestIntervalSeconds:
                updateRequestIntervalSeconds.current,
            });
          },
        );

        socketDefault.on('pollUpdated', async (data: PollUpdatedData) => {
          try {
            await pollUpdated({
              data,
              polls: polls.current,
              poll: poll.current!,
              member: member.current,
              islevel: islevel.current,
              showAlert,
              updatePolls,
              updatePoll,
              updateIsPollModalVisible: updatePollSurfaceVisibility,
            });
          } catch {
            // Handle error
          }
        });

        socketDefault.on(
          'breakoutRoomUpdated',
          async (data: BreakoutRoomUpdatedData) => {
            try {
              await breakoutRoomUpdated({
                data,
                parameters: {
                  ...getAllParams(),
                  ...mediaSFUFunctions(),
                },
              });
            } catch {
              //console.log('error breakoutRoomUpdated', error);
            }
          },
        );
      }

      if (skipSockets) {
        // try remove all listeners related to recoding on  socketDefault and socketAlt
        const events = [
          'roomRecordParams',
          'startRecords',
          'reInitiateRecording',
          'RecordingNotice',
          'timeLeftRecording',
          'stoppedRecording',
        ];
        events.forEach((event) => {
          socketDefault.off(event);
          socketAlt.off(event);
        });
      }

      socketAlt.on(
        'roomRecordParams',
        async ({ recordParams }: { recordParams: RecordParams }) => {
          await roomRecordParams({
            recordParams,
            parameters: { ...getAllParams(), ...mediaSFUFunctions() },
          });
        },
      );

      socketAlt.on('startRecords', async () => {
        await startRecords({
          roomName: roomName.current,
          member: member.current,
          socket: socketAlt,
        });
      });

      socketAlt.on('reInitiateRecording', async () => {
        await reInitiateRecording({
          roomName: roomName.current,
          member: member.current,
          socket: socketAlt,
          adminRestrictSetting: adminRestrictSetting.current,
        });
      });

      socketAlt.on(
        'RecordingNotice',
        async ({ state, userRecordingParam, pauseCount, timeDone }) => {
          await recordingNotice({
            state,
            userRecordingParam,
            pauseCount,
            timeDone,
            parameters: {
              ...getAllParams(),
              ...mediaSFUFunctions(),
            },
          });
        },
      );

      socketAlt.on(
        'timeLeftRecording',
        async ({ timeLeft }: { timeLeft: number }) => {
          timeLeftRecording({
            timeLeft,
            showAlert,
          });
        },
      );

      socketAlt.on(
        'stoppedRecording',
        async ({ state, reason }: { state: string; reason: string }) => {
          await stoppedRecording({
            state,
            reason,
            showAlert,
          });
        },
      );

      if (localLink !== '' && socketDefault && !skipSockets) {
        await join_Room({
          socket: socketDefault,
          roomName: roomName.current,
          islevel: islevel.current,
          member: member.current,
          sec: token,
          apiUserName: apiUserName,
          isLocal: true,
        });
      }

      // there might be change in localSoscket for Community Edition
      let localChanged = false;
      localChanged =
        localSocket.current && localSocket.current.id !== socketAlt.id
          ? true
          : false;

      if (!skipSockets && localChanged) {
        // call the connect socket method again
        await connect_Socket(apiUserName, token, true); // skipSocket = true
        await sleep({ ms: 1000 });
        updateIsLoadingModalVisible(false);
        return socketDefault;
      } else {
        if (link.current !== '' && link.current!.includes('mediasfu.com')) {
          // token might be different for local room
          const token = apiToken.current;
          await join_Room({
            socket:
              connectMediaSFU && socketAlt && socketAlt.id
                ? socketAlt
                : socketDefault,
            roomName: roomName.current,
            islevel: islevel.current,
            member: member.current,
            sec: token,
            apiUserName: apiUserName,
          });
        }

        await receiveRoomMessages({
          socket: socketDefault,
          roomName: roomName.current,
          updateMessages,
        });

        if (!skipSockets) {
          await prepopulateUserMedia({
            name: hostLabel.current,
            parameters: { ...getAllParams(), ...mediaSFUFunctions() },
          });
        }

          updateIsLoadingModalVisible(false);

        return socketDefault;
      }
    } else {
      return null;
    }
  }

  useEffect(() => {
    //update allVideoStreams
    updateAllVideoStreams([
      { producerId: 'youyou', stream: undefined, id: 'youyou', name: 'youyou' },
    ]);

    //update StreamNames
    updateStreamNames([{ id: 'youyou', name: 'youyou', producerId: '' }]);

    // if socket is connected, join the room
    const connectAndAddSocketMethods = async () => {
      const _socket = await connect_Socket(
        apiUserName.current,
        apiToken.current,
      );
      updateSocket(_socket!);
    };

    if (validated) {
      try {
        if (localUIMode.current === false) {
          updateIsLoadingModalVisible(true);
          connectAndAddSocketMethods();
        } else {
          updateIsLoadingModalVisible(false);
        }
      } catch (error) {
        console.log('error connectAndAddSocketMethods', error);
      }

      startMeetingProgressTimer({
        startTime: Date.now() / 1000,
        parameters: { ...getAllParams(), ...mediaSFUFunctions() },
      });

      try {
        if (sourceParameters !== null) {
          sourceParameters = {
            ...getAllParams(),
            ...mediaSFUFunctions(),
          };
          if (updateSourceParameters) {
            publishSourceParameters(sourceParameters);
          }
        }
      } catch {
        console.log('error updateSourceParameters');
      }
    }
  }, [validated]);

  const screenFlowActive =
    screenShareActive ||
    shared.current ||
    shareScreenStarted.current ||
    whiteboardActive ||
    (whiteboardStarted.current && !whiteboardEnded.current);
  const effectiveMainHeightWidth = screenFlowActive ? 84 : mainHeightWidth;

  function renderModernMediasfuUI(forceVisible = false): React.ReactElement {
    const renderSurface = returnUI || forceVisible;

    return (
    <RoomLookContext.Provider value={look}>
    <SafeAreaProvider
      onLayout={look ? undefined : handleContainerLayout}
      style={look ? { flex: 1, backgroundColor: themedPageColor } : {
        marginTop: Platform.OS === 'ios' ? 0 : getStatusBarHeight(),
      }}
    >
    <RoomFrame look={look} inset={validated && !customComponent} onLayout={handleContainerLayout}>
      {(!config || look) && <StatusBar
        animated
        hidden={false}
        networkActivityIndicatorVisible={true}
        translucent={true} // Keep this if you want the content to show behind the status bar
        backgroundColor="rgba(0, 0, 0, 0.2)"
        barStyle={look && !isDarkMode ? 'dark-content' : 'light-content'}
      />}

      {/* MainContainerComponent displays the room and controls */}
      {/* WelcomePage is for authentication of room credentials */}

      {!validated ? (waits && !renderSurface ? null :
        <PrejoinPage
          parameters={{
            imgSrc,
            showAlert,
            updateIsLoadingModalVisible,
            connectSocket,
            connectLocalSocket,
            updateSocket,
            updateLocalSocket,
            updateValidated,
            updateApiUserName,
            updateApiToken,
            updateLink,
            updateRoomName,
            updateMember,
          }}
          credentials={credentials}
          localLink={localLink}
          connectMediaSFU={connectMediaSFU}
          returnUI={renderSurface}
          noUIPreJoinOptions={noUIPreJoinOptions}
          autoProceedPreJoin={autoProceedPreJoin && !waits}
          joinMediaSFURoom={joinMediaSFURoom}
          createMediaSFURoom={createMediaSFURoom}
          onPreJoinError={onPreJoinError}
        />
      ) : customComponent ? (
        React.createElement(customComponent, { parameters: { ...getAllParams(), ...mediaSFUFunctions() } })
      ) : renderSurface ? (
        <MainContainer
          style={containerStyle}
          containerDimensions={{ width: windowWidth, height: windowHeight }}
        >
          {/* Main aspect component containsa ll but the control buttons (as used for webinar and conference) */}
          <MainAspect
            containerDimensions={{ width: windowWidth, height: windowHeight }}
            backgroundColor={themedSurfaceColor}
            containerWidthFraction={1}
            defaultFraction={1 - controlHeight}
            updateIsWideScreen={updateIsWideScreen}
            updateIsMediumScreen={updateIsMediumScreen}
            updateIsSmallScreen={updateIsSmallScreen}
            showControls={
              eventType.current === 'webinar' ||
              eventType.current === 'conference'
            }
            renderContent={renderAttachedSidebarContent}
          >
            {/* MainScreenComponent contains the main grid view and the minor grid view */}
            <LiveSubtitleProvider
              liveSubtitles={liveSubtitles}
              showSubtitlesOnCards={showSubtitlesOnCards.current}
            >
              <MainScreen
                containerDimensions={{ width: windowWidth, height: windowHeight }}
                doStack={true}
                mainSize={effectiveMainHeightWidth}
                containerWidthFraction={mainContentWidthFraction}
                updateComponentSizes={updateComponentSizes}
                defaultFraction={1 - controlHeight}
                componentSizes={componentSizes.current}
                showControls={
                  eventType.current === 'webinar' ||
                  eventType.current === 'conference'
                }
              >
              {/* MainGridComponent shows the main grid view - not used at all in chat event type  and conference event type when screenshare is not active*/}
              {/* MainGridComponent becomes the dominant grid view in broadcast and webinar event types */}
              {/* MainGridComponent becomes the dominant grid view in conference event type when screenshare is active */}

              <MainGrid
                {...(look ? { style: { borderWidth: 0 } } : {})}
                height={componentSizes.current.mainHeight}
                width={componentSizes.current.mainWidth}
                backgroundColor={themedSurfaceColor}
                showAspect={effectiveMainHeightWidth > 0 ? true : false}
                timeBackgroundColor={recordState}
                meetingProgressTime={meetingProgressTime}
                timerComponent={MeetingProgressTimerComponent}
              >
                <FlexibleVideoComponent
                  customWidth={componentSizes.current.mainWidth}
                  customHeight={componentSizes.current.mainHeight}
                  backgroundColor={themedSurfaceColor}
                  rows={1}
                  columns={1}
                  Screenboard={
                    shared.current ? (
                      <ScreenboardComponent
                        parameters={{
                          ...getAllParams(),
                          ...mediaSFUFunctions(),
                        }}
                      />
                    ) : null
                  }
                  componentsToRender={
                    mainGridStream.current ? mainGridStream.current : []
                  }
                  showAspect={
                    mainGridStream.current.length > 0 &&
                    // Hidden only while the whiteboard covers the stage. A screen share (local or remote) is shown here.
                    !(whiteboardStarted.current && !whiteboardEnded.current)
                  }
                />

                <WhiteboardComponent
                  customWidth={componentSizes.current.mainWidth}
                  customHeight={componentSizes.current.mainHeight}
                  isVisible={whiteboardActive}
                  onWhiteboardClose={() => updateIsWhiteboardModalVisible(false)}
                  showAspect={whiteboardStarted.current && !whiteboardEnded.current}
                  parameters={{
                    ...getAllParams(),
                    ...mediaSFUFunctions(),
                  }}
                />

                <ControlButtonsTouch
                  buttons={withoutHidden(controlBroadcastButtons, hidden)}
                  position={'right'}
                  location={'bottom'}
                  direction={'vertical'}
                  showAspect={eventType.current === 'broadcast'}
                />

                {/* Button to launch recording modal */}
                <ControlButtonsTouch
                  buttons={withoutHidden(recordButton, hidden)}
                  direction={'horizontal'}
                  showAspect={
                    eventType.current === 'broadcast' &&
                    !showRecordButtons &&
                    islevel.current === '2'
                  }
                  location="bottom"
                  position="middle"
                />

                {/* Buttons to control recording */}
                <ControlButtonsTouch
                  buttons={withoutHidden(recordButtons, hidden)}
                  direction={'horizontal'}
                  showAspect={
                    eventType.current === 'broadcast' &&
                    showRecordButtons &&
                    islevel.current === '2'
                  }
                  location="bottom"
                  position="middle"
                />

                <ParticipantsCounterBadge
                  participantsCount={participantsCounter.current}
                  position={look ? "topRight" : "bottomLeft"}
                  showBadge={effectiveMainHeightWidth > 0}
                  isDarkMode={isDarkMode}
                />
              </MainGrid>

              {/* OthergridComponent shows the minor grid view - not used at all in broadcast event type */}
              {/* OthergridComponent becomes the dominant grid view in conference (the main grid only gets re-introduced during screenshare) and chat event types */}
              <OtherGrid
                {...(look ? { style: { borderWidth: 0 } } : {})}
                height={componentSizes.current.otherHeight}
                width={componentSizes.current.otherWidth}
                backgroundColor={themedSurfaceColor}
                showAspect={effectiveMainHeightWidth === 100 ? false : true}
                timeBackgroundColor={recordState}
                showTimer={effectiveMainHeightWidth === 0 ? true : false}
                meetingProgressTime={meetingProgressTime}
                timerComponent={MeetingProgressTimerComponent}
              >
                {/* Pagination is only used in conference and webinar event types */}
                <View
                  style={{
                    width:
                      paginationDirection.current === 'horizontal'
                        ? componentSizes.current.otherWidth
                        : paginationHeightWidth.current,
                    height:
                      paginationDirection.current === 'horizontal'
                        ? paginationHeightWidth.current
                        : componentSizes.current.otherHeight,
                    padding: 0,
                    margin: 0,
                    display: doPaginate.current ? 'flex' : 'none',
                    flexDirection:
                      paginationDirection.current === 'horizontal'
                        ? 'row'
                        : 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  {/* Render Pagination component */}
                  <PaginationComponent
                    totalPages={numberPages}
                    currentUserPage={currentUserPage.current}
                    showAspect={doPaginate.current}
                    paginationHeight={paginationHeightWidth.current}
                    direction={paginationDirection.current!}
                    parameters={{ ...getAllParams(), ...mediaSFUFunctions() }}
                  />
                </View>

                {/* AudioGrid contains all the audio only streams */}
                {/* If broadcasting and there are audio only streams (just one), the audio only streams are displayed in the main grid view */}
                {/* If webinar and you are the host, the audio only streams (just one), are displayed in the main grid view */}
                <AudioGridComponent
                  componentsToRender={
                    [
                      ...(audioOnlyStreams.current || []),
                      ...(translationStreams || []),
                    ]
                  }
                />

                <ControlButtonsTouch
                  buttons={withoutHidden(controlChatButtons, hidden)}
                  position={'right'}
                  location={'bottom'}
                  direction={'vertical'}
                  showAspect={eventType.current === 'chat'}
                />

                <FlexibleGridPrimary
                  customWidth={gridSizes.current.gridWidth!}
                  customHeight={gridSizes.current.gridHeight!}
                  rows={gridRows}
                  columns={gridCols}
                  componentsToRender={otherGridStreams[0]}
                  backgroundColor={themedSurfaceColor}
                />

                <FlexibleGridAlt
                  customWidth={gridSizes.current.altGridWidth!}
                  customHeight={gridSizes.current.altGridHeight!}
                  rows={altGridRows}
                  columns={altGridCols}
                  componentsToRender={otherGridStreams[1]}
                  backgroundColor={themedSurfaceColor}
                />

                <ParticipantsCounterBadge
                  participantsCount={participantsCounter.current}
                  position="topRight"
                  showBadge={effectiveMainHeightWidth === 0}
                  isDarkMode={isDarkMode}
                />
              </OtherGrid>
              </MainScreen>
            </LiveSubtitleProvider>
          </MainAspect>

          {/* SubAspectComponent is used for webinar and conference events only to display fixed control buttons */}
          <SubAspect
            {...(look && measuredControlBarHeightPx > 0 ? { style: { height: measuredControlBarHeightPx, width: '100%' } } : {})}
            backgroundColor={themedSurfaceColor}
            containerWidthFraction={1}
            showControls={
              eventType.current === 'webinar' ||
              eventType.current === 'conference'
            }
            defaultFractionSub={controlHeight}
          >
            <View
              onLayout={handleControlStripLayout}
              style={nativeSidebarStyles.controlStripMeasureHost}
            >
              <ControlButtons
                buttons={withoutHidden(controlButtons, hidden)}
                buttonColor={isDarkMode ? 'white' : 'black'} // Set the background color for buttons
                buttonBackgroundColor={{
                  default: 'transparent',
                  pressed: 'transparent',
                }} // Set background color options
                alignment="space-between"
                vertical={false}
                buttonsContainerStyle={{
                  marginTop: 2,
                  marginBottom: 2,
                  backgroundColor: 'transparent',
                }} // Set styles for the buttons container
              />
            </View>
          </SubAspect>
        </MainContainer>
      ) : (
        <></>
      )}

      {renderSurface && (
        <>
          <MenuModalComponent
            backgroundColor={themedMenuColor}
            isVisible={!shouldUseSidebar && isMenuModalVisible}
            onClose={() => updateIsMenuModalVisible(false)}
            customButtons={withoutHidden(customMenuButtons, hidden)}
            {...(hidden?.includes('invite') ? { shareButtons: false } : {})}
            roomName={roomName.current}
            adminPasscode={adminPasscode.current}
            islevel={islevel.current}
            eventType={eventType.current}
            localLink={localLink}
          />

          <EventSettingsModalComponent
            backgroundColor={themedSurfaceColor}
            isEventSettingsModalVisible={!shouldUseSidebar && isSettingsModalVisible}
            updateIsSettingsModalVisible={updateIsSettingsModalVisible}
            onEventSettingsClose={() => updateIsSettingsModalVisible(false)}
            audioSetting={audioSetting.current}
            videoSetting={videoSetting.current}
            screenshareSetting={screenshareSetting.current}
            chatSetting={chatSetting.current}
            updateAudioSetting={updateAudioSetting}
            updateVideoSetting={updateVideoSetting}
            updateScreenshareSetting={updateScreenshareSetting}
            updateChatSetting={updateChatSetting}
            roomName={roomName.current}
            socket={socket.current}
          />

          <RequestsModalComponent
            backgroundColor={themedSurfaceColor}
            isRequestsModalVisible={!shouldUseSidebar && isRequestsModalVisible}
            onRequestClose={() => updateIsRequestsModalVisible(false)}
            requestCounter={requestCounter.current}
            onRequestFilterChange={onRequestFilterChange}
            updateRequestList={updateRequestList}
            requestList={filteredRequestList.current}
            roomName={roomName.current}
            socket={socket.current}
            parameters={{
              updateRequestCounter: updateRequestCounter,
              updateRequestFilter: updateRequestFilter,
              updateRequestList: updateRequestList,
              getUpdatedAllParams,
            }}
          />

          <WaitingRoomModalComponent
            backgroundColor={themedSurfaceColor}
            isWaitingModalVisible={!shouldUseSidebar && isWaitingModalVisible}
            onWaitingRoomClose={() => updateIsWaitingModalVisible(false)}
            waitingRoomCounter={waitingRoomCounter.current}
            onWaitingRoomFilterChange={onWaitingRoomFilterChange}
            waitingRoomList={filteredWaitingRoomList.current}
            updateWaitingList={updateWaitingRoomList}
            roomName={roomName.current}
            socket={socket.current}
            parameters={{
              filteredWaitingRoomList: filteredWaitingRoomList.current,
              getUpdatedAllParams,
            }}
          />

          <CoHostModalComponent
            backgroundColor={themedSurfaceColor}
            isCoHostModalVisible={!shouldUseSidebar && isCoHostModalVisible}
            updateIsCoHostModalVisible={updateIsCoHostModalVisible}
            onCoHostClose={() => updateIsCoHostModalVisible(false)}
            coHostResponsibility={coHostResponsibility.current}
            participants={participants.current}
            currentCohost={coHost.current}
            roomName={roomName.current}
            showAlert={showAlert}
            updateCoHostResponsibility={updateCoHostResponsibility}
            updateCoHost={updateCoHost}
            socket={socket.current}
          />

          <MediaSettingsModalComponent
            backgroundColor={themedMenuColor}
            isMediaSettingsModalVisible={!shouldUseSidebar && isMediaSettingsModalVisible}
            onMediaSettingsClose={() =>
              updateIsMediaSettingsModalVisible(false)
            }
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />

          <ParticipantsModalComponent
            backgroundColor={themedSurfaceColor}
            isParticipantsModalVisible={!shouldUseSidebar && isParticipantsModalVisible}
            onParticipantsClose={() => updateIsParticipantsModalVisible(false)}
            participantsCounter={participantsCounter.current}
            onParticipantsFilterChange={onParticipantsFilterChange}
            parameters={{
              updateParticipants: updateParticipants,
              updateIsParticipantsModalVisible:
                updateIsParticipantsModalVisible,

              updateDirectMessageDetails,
              updateStartDirectMessage,
              updateIsMessagesModalVisible,

              showAlert: showAlert,

              filteredParticipants: filteredParticipants.current,
              participants: filteredParticipants.current,
              roomName: roomName.current,
              islevel: islevel.current,
              member: member.current,
              coHostResponsibility: coHostResponsibility.current,
              coHost: coHost.current,
              eventType: eventType.current,

              startDirectMessage: startDirectMessage.current,
              directMessageDetails: directMessageDetails.current,
              socket: socket.current,

              getUpdatedAllParams: getAllParams,
            }}
          />

          <PanelistsModalComponent
            isPanelistsModalVisible={!shouldUseSidebar && isPanelistsModalVisible}
            onPanelistsClose={() => updateIsPanelistsModalVisible(false)}
            parameters={{
              participants: participants.current,
              panelists: panelists.current,
              member: member.current,
              islevel: islevel.current,
              socket: socket.current,
              roomName: roomName.current,
              showAlert,
              itemPageLimit: itemPageLimit.current,
              panelistsFocused: panelistsFocused.current,
              updatePanelists,
              updatePanelistsFocused,
              getUpdatedAllParams: getAllParams as any,
            }}
          />

          <PermissionsModalComponent
            isPermissionsModalVisible={!shouldUseSidebar && isPermissionsModalVisible}
            onPermissionsClose={() => updateIsPermissionsModalVisible(false)}
            parameters={{
              participants: participants.current,
              member: member.current,
              islevel: islevel.current,
              socket: socket.current,
              roomName: roomName.current,
              showAlert,
              coHostResponsibility: coHostResponsibility.current,
              updateCoHostResponsibility,
              getUpdatedAllParams: getAllParams as any,
            }}
          />

          <DisplaySettingsModalComponent
            backgroundColor={themedSurfaceColor}
            isDisplaySettingsModalVisible={!shouldUseSidebar && isDisplaySettingsModalVisible}
            onDisplaySettingsClose={() =>
              updateIsDisplaySettingsModalVisible(false)
            }
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />

          <RecordingModalComponent
            backgroundColor={themedSurfaceColor}
            isRecordingModalVisible={!shouldUseSidebar && isRecordingModalVisible}
            onClose={() => updateIsRecordingModalVisible(false)}
            startRecording={startRecording}
            confirmRecording={confirmRecording}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />

          <MessagesModalComponent
            backgroundColor={
              eventType.current === 'webinar' ||
              eventType.current === 'conference'
                ? '#f5f5f5'
                : 'rgba(255, 255, 255, 0.25)'
            }
            isMessagesModalVisible={!shouldUseSidebar && isMessagesModalVisible}
            onMessagesClose={() => updateIsMessagesModalVisible(false)}
            messages={messages.current}
            eventType={eventType.current}
            member={member.current}
            islevel={islevel.current}
            coHostResponsibility={coHostResponsibility.current}
            coHost={coHost.current}
            startDirectMessage={startDirectMessage.current}
            directMessageDetails={directMessageDetails.current}
            updateStartDirectMessage={updateStartDirectMessage}
            updateDirectMessageDetails={updateDirectMessageDetails}
            showAlert={showAlert}
            roomName={roomName.current}
            socket={socket.current}
            chatSetting={chatSetting.current}
          />

          <ConfirmExitModalComponent
            backgroundColor={themedMenuColor}
            isConfirmExitModalVisible={isConfirmExitModalVisible}
            onConfirmExitClose={() => updateIsConfirmExitModalVisible(false)}
            member={member.current}
            roomName={roomName.current}
            socket={socket.current}
            islevel={islevel.current}
          />

          <ConfirmHereModalComponent
            backgroundColor={themedMenuColor}
            isConfirmHereModalVisible={isConfirmHereModalVisible}
            onConfirmHereClose={() => updateIsConfirmHereModalVisible(false)}
            member={member.current}
            roomName={roomName.current}
            socket={socket.current}
          />

          <ShareEventModalComponent
            isShareEventModalVisible={!shouldUseSidebar && isShareEventModalVisible}
            onShareEventClose={() => updateIsShareEventModalVisible(false)}
            roomName={roomName.current}
            islevel={islevel.current}
            adminPasscode={adminPasscode.current}
            eventType={eventType.current}
            localLink={localLink}
          />

          <PollModalComponent
            isPollModalVisible={!shouldUseSidebar && isPollModalVisible}
            onClose={() => updatePollSurfaceVisibility(false)}
            member={member.current}
            islevel={islevel.current}
            polls={polls.current}
            poll={poll.current}
            socket={socket.current}
            roomName={roomName.current}
            showAlert={showAlert}
            updateIsPollModalVisible={updatePollSurfaceVisibility}
            handleCreatePoll={handleCreatePoll}
            handleEndPoll={handleEndPoll}
            handleVotePoll={handleVotePoll}
          />

          <BackgroundModalComponent
            isBackgroundModalVisible={!shouldUseSidebar && isBackgroundModalVisible}
            onBackgroundClose={() => updateIsBackgroundModalVisible(false)}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />

          <TranslationSettingsModalComponent
            isTranslationSettingsModalVisible={
              !shouldUseSidebar && isTranslationSettingsModalVisible
            }
            onTranslationSettingsClose={() =>
              updateIsTranslationSettingsModalVisible(false)
            }
            backgroundColor={themedSurfaceColor}
            translationConfig={translationConfig.current}
            member={member.current}
            participants={participants.current}
            audioProducerId={audioProducer.current?.id ?? localAudioProducer.current?.id ?? null}
            mySpokenLanguage={mySpokenLanguage.current}
            mySpokenLanguageEnabled={mySpokenLanguageEnabled.current}
            myDefaultOutputLanguage={myDefaultOutputLanguage.current}
            myDefaultListenLanguage={listenerTranslationPreferences.current.globalLanguage}
            listenPreferences={new Map(
              Array.from(listenerTranslationPreferences.current.perSpeaker.entries())
                .filter(([, preference]) => Boolean(preference.language) && !preference.wantOriginal)
                .map(([speakerId, preference]) => [speakerId, preference.language as string])
            )}
            updateMySpokenLanguage={updateMySpokenLanguage}
            updateMySpokenLanguageEnabled={updateMySpokenLanguageEnabled}
            updateMyDefaultOutputLanguage={updateMyDefaultOutputLanguage}
            applyGlobalListenLanguage={setListenerGlobalPreference}
            applySpeakerListenPreference={setListenerPreferenceForSpeaker}
            clearSpeakerListenPreference={clearListenerPreferenceForSpeaker}
            showSubtitlesOnCards={showSubtitlesOnCards.current}
            updateShowSubtitlesOnCards={updateShowSubtitlesOnCards}
            roomName={roomName.current}
            socket={socket.current}
            showAlert={showAlert}
          />

          <BreakoutRoomsModalComponent
            backgroundColor={themedSurfaceColor}
            isVisible={!shouldUseSidebar && isBreakoutRoomsModalVisible}
            onBreakoutRoomsClose={() =>
              updateIsBreakoutRoomsModalVisible(false)
            }
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />

          <ConfigureWhiteboardModalComponent
            isConfigureWhiteboardModalVisible={!shouldUseSidebar && isConfigureWhiteboardModalVisible}
            onConfigureWhiteboardClose={() =>
              updateIsConfigureWhiteboardModalVisible(false)
            }
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />

          <ScreenboardModalComponent
            isScreenboardModalVisible={!shouldUseSidebar && isScreenboardModalVisible}
            onScreenboardClose={() => updateIsScreenboardModalVisible(false)}
            parameters={{
              ...getAllParams(),
              ...mediaSFUFunctions(),
            }}
          />

          <ScreenAudioPromptHost />
          <NativeScreenCaptureHost />

          <AlertComponentOverride
            visible={alertVisible}
            message={alertMessage}
            type={alertType}
            duration={alertDuration}
            onHide={() => setAlertVisible(false)}
            textColor={'#ffffff'}
          />

          <LoadingModalComponent
            isVisible={isLoadingModalVisible}
            backgroundColor={themedSurfaceColor}
            displayColor="black"
          />
        </>
      )}
    </RoomFrame>
    </SafeAreaProvider>
    </RoomLookContext.Provider>
    );
  }

  return renderModernMediasfuUI(false);
};

const nativeSidebarStyles = StyleSheet.create({
  controlStripMeasureHost: {
    width: '100%',
    alignSelf: 'stretch',
  },
  aspectRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    minWidth: 0,
    minHeight: 0,
  },
  aspectMainColumn: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  detachedOverlayHost: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    position: 'relative',
  },
  panel: {
    position: 'absolute',
    zIndex: 2000,
    elevation: 20,
    shadowColor: '#000000',
    shadowOpacity: 0.24,
    shadowRadius: 18,
    shadowOffset: { width: -8, height: 0 },
    minWidth: 0,
    minHeight: 0,
    overflow: 'hidden',
  },
  inlineAttachedPanel: {
    position: 'relative',
    top: 0,
    right: 0,
    bottom: 0,
    alignSelf: 'stretch',
    borderLeftWidth: 1,
    flexShrink: 0,
    height: '100%',
    maxHeight: '100%',
    minHeight: 0,
  },
  attachedPanel: {
    top: 0,
    right: 0,
    bottom: 0,
    borderLeftWidth: 1,
  },
  detachedPanel: {
    top: 16,
    right: 8,
    bottom: 16,
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  header: {
    minHeight: 52,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  } as any,
  headerButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: 'hidden',
  },
  embeddedModalContent: {
    width: '100%',
    maxWidth: '100%',
    height: '100%',
    maxHeight: '100%',
    alignSelf: 'stretch',
    margin: 0,
    borderRadius: 0,
    borderWidth: 0,
    shadowOpacity: 0,
    elevation: 0,
    flex: 1,
    flexShrink: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
});

export default MediasfuGeneric;
