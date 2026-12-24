// breakout-rooms-v2 (Nov 2026): the server-owned breakout timer on screen. The deadline lives in mediasfu-shared's
// timer store, which breakoutRoomUpdated fills from the server's updates.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import {
  BREAKOUT_DURATION_CHOICES,
  BREAKOUT_WARNING_MS,
  breakoutRemainingMs,
  formatBreakoutRemaining,
  subscribeBreakoutTimer,
} from 'mediasfu-shared';
import { paintStyles } from '../../components_modern/core/roomColors';

/** Milliseconds left on the breakout timer, ticking once a second; null when no timer runs. */
export const useBreakoutCountdown = (): number | null => {
  const [remaining, setRemaining] = useState<number | null>(() => breakoutRemainingMs());
  useEffect(() => {
    const tick = () => setRemaining(breakoutRemainingMs());
    const unsubscribe = subscribeBreakoutTimer(tick);
    const interval = setInterval(tick, 1000);
    tick();
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, []);
  return remaining;
};

export interface BreakoutCountdownProps {
  style?: StyleProp<TextStyle>;
  /** Text before the time, e.g. "Ends in". */
  prefix?: string;
}

/** Time left, e.g. "4:05". Renders nothing when no timer runs; red in the last minute. */
export const BreakoutCountdown: React.FC<BreakoutCountdownProps> = ({ style, prefix }) => {
  const styles = paintStyles(sheet);
  const remaining = useBreakoutCountdown();
  if (remaining === null) return null;
  const warning = remaining <= BREAKOUT_WARNING_MS;
  return (
    <Text
      accessibilityRole="timer"
      accessibilityLiveRegion={warning ? 'polite' : 'none'}
      style={[styles.countdown, warning && styles.countdownWarning, style]}
    >
      {prefix ? `${prefix} ` : ''}
      {formatBreakoutRemaining(remaining)}
    </Text>
  );
};

export interface BreakoutTimerControlsProps {
  /** Breakout rooms are running (time left and +5 min) or not yet (the timer length). */
  running: boolean;
  durationSeconds: number;
  onDurationChange: (seconds: number) => void;
  onExtend: (addSeconds: number) => void;
  isDarkMode?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The host's timer controls: a length before starting; while running, the time left and +5 min. */
export const BreakoutTimerControls: React.FC<BreakoutTimerControlsProps> = ({
  running,
  durationSeconds,
  onDurationChange,
  onExtend,
  isDarkMode,
  style,
}) => {
  const styles = paintStyles(sheet);
  const remaining = useBreakoutCountdown();
  const textColor = isDarkMode ? '#f1f5f9' : '#0f172a';
  return (
    <View style={[styles.row, style]}>
      {!running ? (
        <>
          <Text style={[styles.label, { color: textColor }]}>Timer:</Text>
          {BREAKOUT_DURATION_CHOICES.map((choice) => {
            const selected = choice.seconds === durationSeconds;
            return (
              <Pressable
                key={choice.seconds}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => onDurationChange(choice.seconds)}
                style={[styles.chip, selected && styles.chipSelected]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{choice.label}</Text>
              </Pressable>
            );
          })}
        </>
      ) : (
        <>
          {remaining === null ? (
            <Text style={[styles.label, { color: textColor }]}>No timer</Text>
          ) : (
            <BreakoutCountdown prefix="Ends in" style={{ color: remaining <= BREAKOUT_WARNING_MS ? undefined : textColor }} />
          )}
          <Pressable accessibilityRole="button" onPress={() => onExtend(300)} style={styles.chip}>
            <Text style={styles.chipText}>+5 min</Text>
          </Pressable>
        </>
      )}
    </View>
  );
};

const sheet = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginVertical: 8 },
  label: { fontSize: 14, fontWeight: '600', marginRight: 4 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#94a3b8',
    backgroundColor: '#ffffff',
  },
  chipSelected: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  chipText: { fontSize: 13, color: '#0f172a' },
  chipTextSelected: { color: '#ffffff', fontWeight: '600' },
  countdown: { fontVariant: ['tabular-nums'] },
  countdownWarning: { color: '#d64545', fontWeight: '700' },
});

export default BreakoutTimerControls;
