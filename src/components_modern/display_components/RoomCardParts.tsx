import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import type { AudioCardOptions } from '../../components/displayComponents/AudioCard';
import type { VideoCardOptions } from '../../components/displayComponents/VideoCard';
import { controlMedia } from '../../consumers/controlMedia';
import { getModernColors } from '../core/modernTheme';
import { speakingColor, withAlpha } from '../core/roomColors';

type Card = Pick<AudioCardOptions, 'name' | 'participant' | 'controlUserMedia'> & {
  parameters: AudioCardOptions['parameters'] | VideoCardOptions['parameters'];
};

const STILL = [4, 4, 4, 4];

/** The newest state of the room, read when it is needed. */
const roomOf = (parameters: Card['parameters']) => (parameters as any)?.getCurrentParams?.() ?? parameters;

/** Whether this person is heard, and whether they are muted, as it is now: a card is drawn once and stays. */
export const useSpeaking = ({ name, participant, parameters }: Card): { speaking: boolean; muted: boolean } => {
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(Boolean(participant?.muted));
  useEffect(() => {
    const look = () => {
      const { audioDecibels = [], participants = [] } = roomOf(parameters) ?? {};
      const heard = audioDecibels.find((entry: { name: string }) => entry.name === name || entry.name === participant?.name);
      const person = participants.find((one: { name: string }) => one.name === (participant?.name ?? name)) ?? participant;
      setMuted(Boolean(person?.muted));
      setSpeaking((heard?.averageLoudness ?? 0) > 127.5 && !person?.muted);
    };
    look();
    const timer = setInterval(look, 700);
    return () => clearInterval(timer);
  }, [name, parameters, participant]);
  return { speaking, muted };
};

/** The name of a person, whether they are muted, and their voice. */
export const RoomCardName: React.FC<Card & { speaking: boolean; muted: boolean; dark: boolean; narrow?: boolean }> = ({ name, participant, speaking, muted, dark, narrow }) => {
  const colors = getModernColors(dark);
  const [bars, setBars] = useState(STILL);
  useEffect(() => {
    if (!speaking) {
      setBars(STILL);
      return undefined;
    }
    const timer = setInterval(() => setBars(STILL.map(() => 4 + Math.round(Math.random() * 12))), 160);
    return () => clearInterval(timer);
  }, [speaking]);
  return (
    <View style={[styles.name, { backgroundColor: dark ? withAlpha(colors.roomBackground, 0.78) : 'rgba(255, 255, 255, 0.92)', borderColor: colors.border }]}>
      {muted
        ? <FontAwesome5 name="microphone-slash" size={11} color={colors.danger} />
        : <View style={[styles.dot, { backgroundColor: colors.success }]} />}
      <Text style={[styles.nameText, { color: colors.text }]} numberOfLines={1}>{participant?.displayName || participant?.name || name}</Text>
      {muted || narrow ? null : (
        <View style={styles.bars}>
          {bars.map((height, index) => <View key={index} style={[styles.bar, { height, backgroundColor: speakingColor(dark) }]} />)}
        </View>
      )}
    </View>
  );
};

/** Turn a person's microphone or camera off. Only for those the room lets do it. */
export const RoomCardControls: React.FC<Card & { muted: boolean; dark: boolean }> = ({ participant, parameters, controlUserMedia = controlMedia, muted, dark }) => {
  const colors = getModernColors(dark);
  const room = roomOf(parameters) ?? {};
  const mayControl = room.islevel === '2'
    || (room.coHost && room.coHost === room.member && room.coHostResponsibility?.some((item: { name: string; value: boolean }) => item.name === 'media' && item.value));
  if (!mayControl || !participant?.id || participant.name === room.member) return null;
  const turnOff = (type: 'audio' | 'video') => {
    const now = roomOf(parameters);
    void controlUserMedia({
      participantId: participant.id || '',
      participantName: participant.name,
      type,
      socket: now.socket,
      roomName: now.roomName,
      coHostResponsibility: now.coHostResponsibility,
      showAlert: now.showAlert,
      coHost: now.coHost,
      participants: now.participants,
      member: now.member,
      islevel: now.islevel,
    });
  };
  const camera = Boolean(participant.videoOn || participant.videoID);
  const buttons = [
    { type: 'audio' as const, on: !muted, icon: 'microphone', label: `Mute ${participant.name}` },
    { type: 'video' as const, on: camera, icon: 'video', label: `Turn off the camera of ${participant.name}` },
  ].filter((button) => button.on);
  return (
    <View style={styles.controls}>
      {buttons.map((button) => (
        <Pressable
          key={button.type}
          accessibilityRole="button"
          accessibilityLabel={button.label}
          hitSlop={6}
          onPress={() => turnOff(button.type)}
          style={({ pressed }) => [styles.control, {
            backgroundColor: pressed ? colors.accentSoft : dark ? withAlpha(colors.roomBackground, 0.78) : 'rgba(255, 255, 255, 0.92)',
            borderColor: colors.border,
          }]}
        >
          <FontAwesome5 name={button.icon} size={13} color={colors.text} />
        </Pressable>
      ))}
    </View>
  );
};

/** The foot of a card: the name left, the controls right, so nothing lies over the clock and the people counter above. */
export const RoomCardFoot: React.FC<Card & { speaking: boolean; muted: boolean; dark: boolean; showInfo?: boolean; showControls?: boolean }> = ({
  showInfo = true, showControls = true, ...card
}) => {
  const [width, setWidth] = useState(0);
  // On a small card the name comes first. The same buttons are in the list of people.
  const narrow = width > 0 && width < 170;
  return (
    <View pointerEvents="box-none" style={styles.foot} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      <View pointerEvents="none" style={styles.nameSpace}>{showInfo ? <RoomCardName {...card} narrow={narrow} /> : null}</View>
      {showControls && !narrow ? <RoomCardControls {...card} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  foot: { position: 'absolute', left: 8, right: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 4 },
  nameSpace: { flex: 1, minWidth: 0, flexDirection: 'row' },
  name: { flexShrink: 1, minWidth: 0, minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1 },
  nameText: { flexShrink: 1, fontSize: 13, fontWeight: '600' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 16 },
  bar: { width: 3, borderRadius: 2 },
  controls: { flexDirection: 'row', gap: 6 },
  control: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
