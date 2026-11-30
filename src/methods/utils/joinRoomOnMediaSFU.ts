// Keeps rejoin credentials in AsyncStorage (participant-rejoin-v1) before the first create/join.
import '../../producers/socketReceiveMethods/sessionReplaced';
export type {
  CreateJoinRoomError,
  CreateJoinRoomResponse,
  CreateJoinRoomType,
  CreateRoomOnMediaSFUType,
  JoinRoomOnMediaSFUType,
} from 'mediasfu-shared';
export { joinRoomOnMediaSFU } from 'mediasfu-shared';
