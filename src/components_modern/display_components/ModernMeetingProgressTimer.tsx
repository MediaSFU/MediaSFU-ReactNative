import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MeetingProgressTimer, { MeetingProgressTimerOptions } from '../../components/displayComponents/MeetingProgressTimer';
import { getModernColors, resolveIsDarkMode } from '../core/modernTheme';
import { useRoomLook } from '../core/roomLook';

export type ModernMeetingProgressTimerOptions = MeetingProgressTimerOptions & { isDarkMode?: boolean; parameters?: any };

export const ModernMeetingProgressTimer: React.FC<ModernMeetingProgressTimerOptions> = (props) => {
  const look = useRoomLook();
  const colors = getModernColors(look?.isDarkMode ?? resolveIsDarkMode(props));
  if (look) {
    if (props.showTimer === false) return null;
    // Left above, away from the people counter. The dot tells the state of a recording, as the whole clock did.
    return (
      <View pointerEvents="none" style={[styles.clock, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.dot, { backgroundColor: STATE[props.initialBackgroundColor ?? ''] ?? colors.accent }]} />
        <Text style={[styles.time, { color: colors.text }]}>{props.meetingProgressTime}</Text>
      </View>
    );
  }

  return (
    <MeetingProgressTimer
      {...props}
      initialBackgroundColor={props.initialBackgroundColor ?? colors.accent}
      textStyle={[
        {
          color: colors.invertedText,
          fontWeight: '800',
        },
        props.textStyle,
      ] as any}
    />
  );
};

const STATE: Record<string, string> = { green: '#22c55e', red: '#ef4444', yellow: '#facc15' };

const styles = StyleSheet.create({
  clock: { position: 'absolute', top: 14, left: 14, zIndex: 6, elevation: 6, minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  time: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
});

export default ModernMeetingProgressTimer;