// BreakoutRoomsModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  FlatList,
  ScrollView,
  Dimensions,
  StyleProp,
  ViewStyle,
} from 'react-native';
import RNPickerSelect from 'react-native-picker-select';
import {
  BreakoutParticipant,
  Participant,
  ShowAlert,
} from '../../@types/types';
import { getModalPosition } from '../../methods/utils/getModalPosition';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import { Socket } from 'socket.io-client';
import { extendBreakoutTimer, setBreakoutTimer, validateBreakoutRooms } from 'mediasfu-shared';
import { BreakoutTimerControls } from './BreakoutTimerControls';
import { createThemedPickerSelectStyles, getModalBodyTheme } from '../../components_modern/core/modalBodyTheme';
import { paint } from '../../components_modern/core/roomColors';
import { useRoomLook } from '../../components_modern/core/roomLook';

interface EditRoomModalOptions {
  editRoomModalVisible: boolean;
  setEditRoomModalVisible: (visible: boolean) => void;
  currentRoom: BreakoutParticipant[] | null;
  participantsRef: React.MutableRefObject<Participant[]>;
  handleAddParticipant: (
    roomIndex: number,
    participant: Participant | BreakoutParticipant
  ) => void;
  handleRemoveParticipant: (
    roomIndex: number,
    participant: Participant | BreakoutParticipant
  ) => void;
  currentRoomIndex: number | null;
  isDarkMode?: boolean;
}

/**
 * Parameters that power the breakout room management workflow within `BreakoutRoomsModal`.
 *
 * @interface BreakoutRoomsModalParameters
 *
 * **Participants & Rooms:**
 * @property {Participant[]} participants Full participant roster.
 * @property {BreakoutParticipant[][]} breakoutRooms Current room assignments.
 * @property {number | null} currentRoomIndex Index of the room in focus.
 *
 * **Session Context:**
 * @property {string} roomName Active room identifier.
 * @property {Socket} socket Primary socket connection.
 * @property {Socket} [localSocket] Optional local socket for mirrored events.
 * @property {ShowAlert} [showAlert] Alert helper for UI feedback.
 *
 * **Display State:**
 * @property {string} meetingDisplayType Current display mode.
 * @property {string} prevMeetingDisplayType Previous display mode before breakout.
 * @property {boolean} shareScreenStarted Whether screen share is active.
 * @property {boolean} shared Indicates shared content state.
 * @property {boolean} breakOutRoomStarted Flag when breakout is active.
 * @property {boolean} breakOutRoomEnded Flag when breakout has ended.
 * @property {boolean} isBreakoutRoomsModalVisible Whether modal is visible.
 * @property {boolean} canStartBreakout Whether start button should be enabled.
 *
 * **Limits & Utilities:**
 * @property {number} itemPageLimit Maximum participants per room.
 * @property {() => BreakoutRoomsModalParameters} getUpdatedAllParams Helper returning refreshed parameters.
 *
 * **State Updaters:**
 * @property {(started: boolean) => void} updateBreakOutRoomStarted Setter for breakout start flag.
 * @property {(ended: boolean) => void} updateBreakOutRoomEnded Setter for breakout end flag.
 * @property {(roomIndex: number) => void} updateCurrentRoomIndex Setter for current room index.
 * @property {(canStart: boolean) => void} updateCanStartBreakout Controls breakout eligibility.
 * @property {(breakoutRooms: BreakoutParticipant[][]) => void} updateBreakoutRooms Persists room assignments.
 * @property {(displayType: string) => void} updateMeetingDisplayType Updates meeting display type.
 *
 * @property {[key: string]: any} [key:string] Additional dynamic parameters forwarded internally.
 */
export interface BreakoutRoomsModalParameters {
  /** Keeps the display type to restore when breakouts end. */
  updatePrevMeetingDisplayType?: (displayType: string) => void;
  participants: Participant[];
  showAlert?: ShowAlert;
  socket: Socket;
  localSocket?: Socket;
  itemPageLimit: number;
  meetingDisplayType: string;
  prevMeetingDisplayType: string;
  roomName: string;
  shareScreenStarted: boolean;
  shared: boolean;
  breakOutRoomStarted: boolean;
  breakOutRoomEnded: boolean;
  isBreakoutRoomsModalVisible: boolean;
  currentRoomIndex: number | null;
  canStartBreakout: boolean;
  breakoutRooms: BreakoutParticipant[][];
  updateBreakOutRoomStarted: (started: boolean) => void;
  updateBreakOutRoomEnded: (ended: boolean) => void;
  updateCurrentRoomIndex: (roomIndex: number) => void;
  updateCanStartBreakout: (canStart: boolean) => void;
  updateBreakoutRooms: (breakoutRooms: BreakoutParticipant[][]) => void;
  updateMeetingDisplayType: (displayType: string) => void;
  getUpdatedAllParams: () => BreakoutRoomsModalParameters;
  [key: string]: any;
}

/**
 * Options for rendering the `BreakoutRoomsModal` component.
 *
 * @interface BreakoutRoomsModalOptions
 *
 * **Modal Control:**
 * @property {boolean} isVisible Determines visibility state.
 * @property {() => void} onBreakoutRoomsClose Invoked when the modal should close.
 *
 * **Parameters:**
 * @property {BreakoutRoomsModalParameters} parameters Parameter bundle containing breakout state and setters.
 *
 * **Appearance:**
 * @property {'topRight' | 'topLeft' | 'bottomRight' | 'bottomLeft'} [position='topRight'] Anchor position on screen.
 * @property {string} [backgroundColor='#83c0e9'] Background color.
 * @property {StyleProp<ViewStyle>} [style] Additional styling for the modal container.
 *
 * **Advanced Render Overrides:**
 * @property {(options: { defaultContent: JSX.Element; dimensions: { width: number; height: number } }) => JSX.Element} [renderContent]
 * Override for the inner layout.
 * @property {(options: { defaultContainer: JSX.Element; dimensions: { width: number; height: number } }) => JSX.Element} [renderContainer]
 * Override for the outer container implementation.
 */
export interface BreakoutRoomsModalOptions {
  isVisible: boolean;
  onBreakoutRoomsClose: () => void;
  parameters: BreakoutRoomsModalParameters;
  position?: 'topRight' | 'topLeft' | 'bottomRight' | 'bottomLeft';
  backgroundColor?: string;
  isDarkMode?: boolean;
  style?: StyleProp<ViewStyle>;
  renderContent?: (options: {
    defaultContent: JSX.Element;
    dimensions: { width: number; height: number };
  }) => JSX.Element;
  renderContainer?: (options: {
    defaultContainer: JSX.Element;
    dimensions: { width: number; height: number };
  }) => JSX.Element;
}

// Export the type definition for the function
export type BreakoutRoomsModalType = (
  options: BreakoutRoomsModalOptions
) => JSX.Element;

// EditRoomModal component with types
const EditRoomModal: React.FC<EditRoomModalOptions> = ({
  editRoomModalVisible,
  setEditRoomModalVisible,
  currentRoom,
  participantsRef,
  handleAddParticipant,
  handleRemoveParticipant,
  currentRoomIndex,
  isDarkMode,
}) => {
  const theme = getModalBodyTheme(isDarkMode);
  const shouldUseModernTheme = typeof isDarkMode === 'boolean';

  const renderAssignedParticipant = ({
    item,
    index,
  }: {
    item: BreakoutParticipant;
    index: number;
  }) => (
    <View style={[styles.listItem, { borderBottomColor: theme.dividerColor }]} key={index}>
      <Text style={{ color: theme.textColor }}>{item.name}</Text>
      <Pressable
        onPress={() => handleRemoveParticipant(currentRoomIndex!, item)}
        style={styles.iconButton}
      >
        <FontAwesome5 name="times" size={20} color={theme.dangerColor} />
      </Pressable>
    </View>
  );

  const renderUnassignedParticipant = ({
    item,
    index,
  }: {
    item: Participant;
    index: number;
  }) => (
    <View style={[styles.listItem, { borderBottomColor: theme.dividerColor }]} key={index}>
      <Text style={{ color: theme.textColor }}>{item.name}</Text>
      <Pressable
        onPress={() => handleAddParticipant(currentRoomIndex!, item)}
        style={styles.iconButton}
      >
        <FontAwesome5 name="plus" size={20} color={theme.successColor} />
      </Pressable>
    </View>
  );

  return (
    <Modal
      transparent={true}
      animationType="slide"
      visible={editRoomModalVisible}
      onRequestClose={() => setEditRoomModalVisible(false)}
    >
      <View style={styles.modalContainer}>
        <View style={[styles.modalContent, shouldUseModernTheme ? { backgroundColor: paint('#0f172a'), borderColor: theme.borderColor } : null]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: theme.textColor }]}>
              Edit Room {currentRoomIndex + 1} <FontAwesome5 name="pen" color={theme.iconColor} />
            </Text>
            <Pressable onPress={() => setEditRoomModalVisible(false)}>
              <FontAwesome5 name="times" size={20} color={theme.iconColor} />
            </Pressable>
          </View>
          <FlatList
            data={currentRoom}
            renderItem={renderAssignedParticipant}
            keyExtractor={(item, index) => `${item.name}-${index}`}
            ListHeaderComponent={
              <Text style={[styles.listTitle, { color: theme.textColor }]}>
                Assigned Participants <FontAwesome5 name="users" color={theme.iconColor} />
              </Text>
            }
            ListEmptyComponent={
              <View style={[styles.listItem, { borderBottomColor: theme.dividerColor }]}>
                <Text style={{ color: theme.mutedTextColor }}>None assigned</Text>
              </View>
            }
          />
          <FlatList
            data={participantsRef.current.filter(
              (participant) => participant.breakRoom == null,
            )}
            renderItem={renderUnassignedParticipant}
            keyExtractor={(item, index) => `${item.name}-${index}`}
            ListHeaderComponent={
              <Text style={[styles.listTitle, { color: theme.textColor }]}>
                Unassigned Participants <FontAwesome5 name="users" color={theme.iconColor} />
              </Text>
            }
            ListEmptyComponent={
              <View style={[styles.listItem, { borderBottomColor: theme.dividerColor }]}>
                <Text style={{ color: theme.mutedTextColor }}>None pending</Text>
              </View>
            }
          />
        </View>
      </View>
    </Modal>
  );
};

/**
 * BreakoutRoomsModal orchestrates the lifecycle of breakout rooms: creation, participant assignment,
 * and coordination of start/stop events. It surfaces helpers for random/manual assignment, exposes
 * socket context, and supports advanced customization through render overrides.
 *
 * ### Key Features
 * - Random and manual room assignment with per-room validation.
 * - Editing experience via nested modal for participant allocation.
 * - Keeps track of breakout state flags (`canStartBreakout`, `breakOutRoomStarted`, etc.).
 * - Provides override hooks and theming support for bespoke UI.
 *
 * ### Accessibility
 * - Buttons and controls include descriptive icons and labels.
 * - Scroll views ensure large rosters remain navigable.
 *
 * @param {BreakoutRoomsModalOptions} props Modal configuration and breakout parameters.
 * @returns {JSX.Element} Rendered breakout manager modal.
 *
 * @example Basic usage aligned to default styling.
 * ```tsx
 * <BreakoutRoomsModal
 *   isVisible={isVisible}
 *   onBreakoutRoomsClose={hide}
 *   parameters={parameters}
 * />
 * ```
 *
 * @example Custom container for glassmorphism effect.
 * ```tsx
 * <BreakoutRoomsModal
 *   {...props}
 *   style={{ borderRadius: 20 }}
 *   renderContainer={({ defaultContainer }) => (
 *     <BlurView intensity={50}>{defaultContainer}</BlurView>
 *   )}
 * />
 * ```
 */
const BreakoutRoomsModal: React.FC<BreakoutRoomsModalOptions> = ({
  isVisible,
  onBreakoutRoomsClose,
  parameters,
  position = 'topRight',
  backgroundColor = '#83c0e9',
  isDarkMode,
  style,
  renderContent,
  renderContainer,
}) => {
  const {
    participants,
    showAlert,
    socket,
    localSocket,
    itemPageLimit,
    meetingDisplayType,
    prevMeetingDisplayType,
    roomName,
    shareScreenStarted,
    shared,
    breakOutRoomStarted,
    breakOutRoomEnded,
    currentRoomIndex,
    canStartBreakout,
    breakoutRooms,
    updateBreakOutRoomStarted,
    updateBreakOutRoomEnded,
    updateCurrentRoomIndex,
    updateCanStartBreakout,
    updateBreakoutRooms,
    updateMeetingDisplayType,
  } = parameters;

  const participantsRef = useRef<Participant[]>(participants);
  const breakoutRoomsRef = useRef<BreakoutParticipant[][]>(
    breakoutRooms && breakoutRooms.length > 0 ? [...breakoutRooms] : [],
  );

  const [numRooms, setNumRooms] = useState<string>('');
  const [newParticipantAction, setNewParticipantAction] =
    useState<string>('autoAssignNewRoom');
  const [currentRoom, setCurrentRoom] = useState<BreakoutParticipant[]>([]);
  const [editRoomModalVisible, setEditRoomModalVisible] =
    useState<boolean>(false);

  const [startBreakoutButtonVisible, setStartBreakoutButtonVisible] =
    useState<boolean>(false);
  const [stopBreakoutButtonVisible, setStopBreakoutButtonVisible] =
    useState<boolean>(false);

  const screenWidth = Dimensions.get('window').width;
  let modalWidth = 0.9 * screenWidth;
  if (modalWidth > 600) {
    modalWidth = 600;
  }

  const checkCanStartBreakout = () => {
    if (canStartBreakout) {
      setStartBreakoutButtonVisible(true);
      setStopBreakoutButtonVisible(breakOutRoomStarted && !breakOutRoomEnded);
    } else {
      setStartBreakoutButtonVisible(false);
      setStopBreakoutButtonVisible(false);
    }
  };

  useEffect(() => {
    if (isVisible) {
      const filteredParticipants = participants.filter(
        (participant: Participant) => participant.islevel !== '2',
      );
      participantsRef.current = filteredParticipants;
      breakoutRoomsRef.current =
        breakoutRooms && breakoutRooms.length > 0 ? [...breakoutRooms] : [];
      checkCanStartBreakout();
    }
  }, [isVisible]);

  const handleRandomAssign = () => {
    const numRoomsInt = parseInt(numRooms, 10);
    if (!numRoomsInt || numRoomsInt <= 0) {
      showAlert?.({
        message: 'Please enter a valid number of rooms',
        type: 'danger',
      });
      return;
    }

    const newBreakoutRooms: BreakoutParticipant[][] = Array.from(
      { length: numRoomsInt },
      (): BreakoutParticipant[] => [],
    );
    const shuffledParticipants = [...participantsRef.current].sort(
      () => 0.5 - Math.random(),
    );

    shuffledParticipants.forEach((participant, index) => {
      const roomIndex = index % numRoomsInt;
      if (newBreakoutRooms[roomIndex].length < itemPageLimit) {
        const participant_: BreakoutParticipant = {
          name: participant.name,
          breakRoom: roomIndex,
        };
        newBreakoutRooms[roomIndex].push(participant_);
        participant.breakRoom = roomIndex;
      } else {
        for (let i = 0; i < numRoomsInt; i++) {
          if (newBreakoutRooms[i].length < itemPageLimit) {
            newBreakoutRooms[i].push(participant);
            participant.breakRoom = i;
            break;
          }
        }
      }
    });
    breakoutRoomsRef.current = newBreakoutRooms;
    checkCanStartBreakout();
  };

  const handleManualAssign = () => {
    const numRoomsInt = parseInt(numRooms, 10);
    if (!numRoomsInt || numRoomsInt <= 0) {
      showAlert?.({
        message: 'Please enter a valid number of rooms',
        type: 'danger',
      });
      return;
    }

    breakoutRoomsRef.current = Array.from(
      { length: numRoomsInt },
      (): BreakoutParticipant[] => [],
    );
    updateCanStartBreakout(false);
    checkCanStartBreakout();
  };

  const handleAddRoom = () => {
    breakoutRoomsRef.current = [...breakoutRoomsRef.current, []];
    updateCanStartBreakout(false);
    checkCanStartBreakout();
  };

  const handleSaveRooms = () => {
    if (validateRooms()) {
      updateBreakoutRooms(breakoutRoomsRef.current);
      updateCanStartBreakout(true);
      checkCanStartBreakout();
      showAlert?.({ message: 'Rooms saved successfully', type: 'success' });
    } else {
      showAlert?.({ message: 'Rooms validation failed', type: 'danger' });
    }
  };

  // breakout-rooms-v2: the server's rules and reasons; an edit of running rooms may leave a room empty.
  const validateRooms = (): boolean => {
    const result = validateBreakoutRooms({
      rooms: breakoutRoomsRef.current,
      itemPageLimit,
      allowEmptyRooms: breakOutRoomStarted && !breakOutRoomEnded,
    });
    if (!result.ok) {
      showAlert?.({ message: result.reason || 'Rooms validation failed', type: 'danger' });
      return false;
    }
    return true;
  };

  // breakout-rooms-v2: optional timer length for a new start (0 = no timer).
  const [durationSeconds, setDurationSeconds] = useState<number>(0);

  const handleExtendTimer = (addSeconds: number) => {
    extendBreakoutTimer({ socket, roomName, addSeconds, showAlert });
  };

  const handleStartBreakout = () => {
    if (shareScreenStarted || shared) {
      showAlert?.({
        message:
          'You cannot start breakout rooms while screen sharing is active',
        type: 'danger',
      });
      return;
    }

    if (canStartBreakout) {
      const emitName =
        breakOutRoomStarted && !breakOutRoomEnded
          ? 'updateBreakout'
          : 'startBreakout';
      const filteredBreakoutRooms = breakoutRoomsRef.current.map((room) =>
        room.map(({ name, breakRoom }) => ({ name, breakRoom })),
      );
      socket.emit(
        emitName,
        {
          breakoutRooms: filteredBreakoutRooms,
          newParticipantAction,
          roomName,
          ...(emitName === 'startBreakout' && durationSeconds > 0 ? { durationSeconds } : {}),
        },
        (response: { success: boolean; reason: string; endsAt?: number; serverNow?: number }) => {
          if (response.success) {
            showAlert?.({ message: 'Breakout rooms active', type: 'success' });
            if (emitName === 'startBreakout') {
              // The broadcast that follows sees breakouts already started, so keep the display type here.
              parameters.updatePrevMeetingDisplayType?.(meetingDisplayType);
              if (response.endsAt) {
                setBreakoutTimer({ endsAt: response.endsAt, serverNow: response.serverNow, timerSeconds: durationSeconds });
              }
            }
            updateBreakOutRoomStarted(true);
            updateBreakOutRoomEnded(false);
            onBreakoutRoomsClose();
            if (meetingDisplayType !== 'all') {
              updateMeetingDisplayType('all');
            }
          } else {
            showAlert?.({ message: response.reason, type: 'danger' });
          }
        },
      );

      if (localSocket && localSocket.id) {
        try {
          localSocket.emit(emitName, { breakoutRooms: filteredBreakoutRooms, newParticipantAction, roomName }, (response: { success: boolean; reason: string }) => {
            if (response.success) {
              // do nothing
            }
          });
        } catch {
          console.log('Error starting local breakout rooms:');
        }
      }
    }
  };

  const handleStopBreakout = () => {
    socket.emit(
      'stopBreakout',
      { roomName },
      (response: { success: boolean; reason: string }) => {
        if (response.success) {
          showAlert?.({ message: 'Breakout rooms stopped', type: 'success' });
          updateBreakOutRoomStarted(false);
          updateBreakOutRoomEnded(true);
          onBreakoutRoomsClose();
          if (meetingDisplayType !== prevMeetingDisplayType) {
            updateMeetingDisplayType(prevMeetingDisplayType);
          }
        } else {
          showAlert?.({ message: response.reason, type: 'danger' });
        }
      },
    );

    if (localSocket && localSocket.id) {
      try {
        localSocket.emit('stopBreakout', { roomName }, (response: { success: boolean; reason: string }) => {
          if (response.success) {
            // do nothing
          }
        });
      } catch {
        console.log('Error stopping local breakout rooms:');
      }
    }
  };

  const handleEditRoom = (roomIndex: number) => {
    updateCurrentRoomIndex(roomIndex);
    setCurrentRoom(breakoutRoomsRef.current[roomIndex]);
    setEditRoomModalVisible(true);
    updateCanStartBreakout(false);
    checkCanStartBreakout();
  };

  const handleDeleteRoom = (roomIndex: number) => {
    const room = breakoutRoomsRef.current[roomIndex];
    room.forEach((participant) => (participant.breakRoom = null));
    const newBreakoutRooms = [...breakoutRoomsRef.current];
    newBreakoutRooms.splice(roomIndex, 1);

    newBreakoutRooms.forEach((room, index) => {
      room.forEach((participant) => (participant.breakRoom = index));
    });

    breakoutRoomsRef.current = newBreakoutRooms;
    checkCanStartBreakout();
  };

  const handleAddParticipant = (
    roomIndex: number,
    participant: Participant | BreakoutParticipant,
  ) => {
    if (breakoutRoomsRef.current[roomIndex].length < itemPageLimit) {
      const newBreakoutRooms = [...breakoutRoomsRef.current];
      const participant_: BreakoutParticipant = {
        name: participant.name,
        breakRoom: roomIndex,
      };
      newBreakoutRooms[roomIndex].push(participant_);
      breakoutRoomsRef.current = newBreakoutRooms;
      participant.breakRoom = roomIndex;
      if (currentRoomIndex != null) {
        handleEditRoom(currentRoomIndex);
      }
    } else {
      showAlert?.({ message: 'Room is full', type: 'danger' });
    }
  };

  const handleRemoveParticipant = (
    roomIndex: number,
    participant: Participant | BreakoutParticipant,
  ) => {
    const newBreakoutRooms = [...breakoutRoomsRef.current];
    newBreakoutRooms[roomIndex] = newBreakoutRooms[roomIndex].filter(
      (p) => p !== participant,
    );
    breakoutRoomsRef.current = newBreakoutRooms;
    participant.breakRoom = null;
    if (currentRoomIndex != null) {
      handleEditRoom(currentRoomIndex);
    }
  };

  const dimensions = { width: modalWidth, height: 0 };
  const theme = getModalBodyTheme(isDarkMode);
  const shouldUseModernTheme = typeof isDarkMode === 'boolean';
  const own = useRoomLook() ? {
    icon: theme.textColor,
    text: { color: theme.textColor },
    input: { color: theme.inputTextColor, backgroundColor: theme.inputBackgroundColor, borderColor: theme.borderColor },
    button: { backgroundColor: theme.badgeBackgroundColor },
    card: { backgroundColor: theme.rowBackgroundColor },
    cardBody: { borderTopColor: theme.dividerColor },
    listItem: { borderBottomColor: theme.dividerColor },
  } : {};
  const themedPickerSelectStyles = createThemedPickerSelectStyles(theme);

  const defaultContent = (
    <>
      <View style={styles.modalHeader}>
        <Text style={[styles.modalTitle, own.text]}>
          Breakout Rooms <FontAwesome5 name="door-open" />
        </Text>
        <Pressable onPress={onBreakoutRoomsClose}>
          <FontAwesome5 name="times" size={20} color={own.icon ?? "#000"} />
        </Pressable>
      </View>
      <FlatList
        ListHeaderComponent={
          <View>
            <View style={styles.formGroup}>
              <Text style={own.text}>
                Number of Rooms <FontAwesome5 name="users" />
              </Text>
              <TextInput
                style={[styles.input, own.input]}
                value={numRooms}
                onChangeText={setNumRooms}
                inputMode="numeric"
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.buttonGroup}>
                <Pressable
                  style={[styles.button, own.button]}
                  onPress={handleRandomAssign}
                >
                  <FontAwesome5 name="random" size={20} color={own.icon ?? "#fff"} />
                  <Text style={[styles.buttonText, own.text]}>Random</Text>
                </Pressable>
                <Pressable
                  style={[styles.button, own.button]}
                  onPress={handleManualAssign}
                >
                  <FontAwesome5
                    name="hand-pointer"
                    size={20}
                    color={own.icon ?? "#fff"}
                  />
                  <Text style={[styles.buttonText, own.text]}>Manual</Text>
                </Pressable>
                <Pressable style={[styles.button, own.button]} onPress={handleAddRoom}>
                  <FontAwesome5 name="plus" size={20} color={own.icon ?? "#fff"} />
                  <Text style={[styles.buttonText, own.text]}>Add Room</Text>
                </Pressable>
                <Pressable style={[styles.button, own.button]} onPress={handleSaveRooms}>
                  <FontAwesome5 name="save" size={20} color={own.icon ?? "#fff"} />
                  <Text style={[styles.buttonText, own.text]}>Save Rooms</Text>
                </Pressable>
              </View>
            </ScrollView>
            <View style={styles.formGroup}>
              <Text style={own.text}>
                New Participant Action <FontAwesome5 name="users" />
              </Text>
              <RNPickerSelect
                style={own.text ? themedPickerSelectStyles : pickerSelectStyles}
                value={newParticipantAction}
                onValueChange={(value) => setNewParticipantAction(value)}
                items={[
                  { label: 'Add to new room', value: 'autoAssignNewRoom' },
                  {
                    label: 'Add to open room',
                    value: 'autoAssignAvailableRoom',
                  },
                  { label: 'No action', value: 'manualAssign' },
                ]}
                placeholder={{}}
                useNativeAndroidPickerStyle={false}
              />
            </View>
          </View>
        }
        data={breakoutRoomsRef.current}
        keyExtractor={(item, index) => `room-${index}`}
        renderItem={({ item, index: roomIndex }) => (
          <View style={[styles.card, own.card]}>
            <View style={styles.cardHeader}>
              <Text style={own.text}>
                Room {roomIndex + 1} <FontAwesome5 name="users" />
              </Text>
              <View style={styles.cardHeaderButtons}>
                <Pressable
                  onPress={() => handleEditRoom(roomIndex)}
                  style={styles.iconButton}
                >
                  <FontAwesome5 name="pen" size={20} color={own.icon ?? "#000"} />
                </Pressable>
                <Pressable
                  onPress={() => handleDeleteRoom(roomIndex)}
                  style={styles.iconButton}
                >
                  <FontAwesome5 name="times" size={20} color={own.icon ?? "#000"} />
                </Pressable>
              </View>
            </View>
            <View style={[styles.cardBody, own.cardBody]}>
              {item.map((participant, index) => (
                <View key={index} style={[styles.listItem, own.listItem]}>
                  <Text style={own.text}>{participant.name}</Text>
                  <Pressable
                    onPress={() =>
                      handleRemoveParticipant(roomIndex, participant)
                    }
                    style={styles.iconButton}
                  >
                    <FontAwesome5 name="times" size={20} color={own.icon ?? "#000"} />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        )}
        ListFooterComponent={
          <View>
          <BreakoutTimerControls
            running={breakOutRoomStarted && !breakOutRoomEnded}
            durationSeconds={durationSeconds}
            onDurationChange={setDurationSeconds}
            onExtend={handleExtendTimer}
            isDarkMode={isDarkMode}
          />
          <View style={styles.buttonGroup}>
            {startBreakoutButtonVisible && (
              <Pressable
                style={[styles.button, own.button]}
                onPress={handleStartBreakout}
              >
                <Text style={[styles.buttonText, own.text]}>
                  {breakOutRoomStarted && !breakOutRoomEnded
                    ? 'Update Breakout'
                    : 'Start Breakout'}
                </Text>
                <FontAwesome5
                  name={
                    breakOutRoomStarted && !breakOutRoomEnded
                      ? 'sync'
                      : 'play'
                  }
                  size={16}
                  color={
                    breakOutRoomStarted && !breakOutRoomEnded
                      ? 'yellow'
                      : 'green'
                  }
                />
              </Pressable>
            )}
            {stopBreakoutButtonVisible && (
              <Pressable style={[styles.button, own.button]} onPress={handleStopBreakout}>
                <Text style={[styles.buttonText, own.text]}>Stop Breakout</Text>
                <FontAwesome5 name="stop" size={16} color="red" />
              </Pressable>
            )}
          </View>
          </View>
        }
      />
      <EditRoomModal
        editRoomModalVisible={editRoomModalVisible}
        setEditRoomModalVisible={setEditRoomModalVisible}
        currentRoom={currentRoom}
        participantsRef={participantsRef}
        handleAddParticipant={handleAddParticipant}
        handleRemoveParticipant={handleRemoveParticipant}
        currentRoomIndex={currentRoomIndex}
      />
    </>
  );

  const content = renderContent
    ? renderContent({ defaultContent, dimensions })
    : defaultContent;

  const defaultContainer = (
    <Modal
      transparent={true}
      animationType="slide"
      visible={isVisible}
      onRequestClose={onBreakoutRoomsClose}
    >
      <View style={[styles.modalContainer, getModalPosition({ position })]}>
        <View
          style={[
            styles.modalContent,
            { backgroundColor: backgroundColor, width: modalWidth },
            style,
          ]}
        >
          {content}
        </View>
      </View>
    </Modal>
  );

  return renderContainer
    ? renderContainer({ defaultContainer, dimensions })
    : defaultContainer;
};

const pickerSelectStyles = StyleSheet.create({
  inputIOS: {
    fontSize: 16,
    paddingVertical: 2,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'black',
    borderRadius: 4,
    color: 'black',
    paddingRight: 30,
  },
  inputAndroid: {
    fontSize: 16,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderWidth: 0.5,
    borderColor: 'black',
    borderRadius: 8,
    color: 'black',
    paddingRight: 30,
  },
  inputWeb: {
    fontSize: 14,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 0.5,
    borderColor: 'purple',
    borderRadius: 8,
    color: 'black',
    paddingRight: 30, // To ensure the text is never behind the icon
    backgroundColor: 'white',
    marginBottom: 10,
  },
});

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    zIndex: 9,
    elevation: 9,
  },
  modalContent: {
    height: '70%',
    backgroundColor: '#83c0e9',
    borderRadius: 0,
    borderWidth: 2,
    borderColor: '#00000',
    padding: 20,
    maxHeight: '75%',
    maxWidth: '90%',
    zIndex: 9,
    elevation: 9,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'black',
  },
  formGroup: {
    marginBottom: 15,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 5,
    padding: 10,
    marginTop: 5,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8D9BAB',
    padding: 5,
    margin: 5,
    borderRadius: 5,
  },
  buttonText: {
    color: '#fff',
    marginLeft: 5,
    marginRight: 5,
  },
  buttonGroup: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    marginBottom: 10,
    padding: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardHeaderButtons: {
    flexDirection: 'row',
  },
  cardBody: {
    borderTopWidth: 1,
    borderTopColor: '#ccc',
    paddingTop: 10,
  },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
    paddingVertical: 5,
  },
  iconButton: {
    padding: 5,
  },
  listTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
});

export default BreakoutRoomsModal;
