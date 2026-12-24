import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import { paint } from '../../components_modern/core/roomColors';

export interface ScreenShareSelfPanelOptions {
  isDarkMode?: boolean;
  /** When the share started (ms since epoch). Shows a running timer when given. */
  startedAt?: number | null;
  /** Stops the share. The button is hidden when it is not given. */
  onStop?: () => void | Promise<void>;
  /** What is shared, such as "Your entire screen". */
  sharingLabel?: string;
  /** One line under the title. */
  detail?: string;
}

export type ScreenShareSelfPanelType = (options: ScreenShareSelfPanelOptions) => React.JSX.Element;

const STOP_COLOR = '#DC2626';

const formatElapsed = (startedAt: number): string => {
  const total = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const h = Math.floor(total / 3600);
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
};

/**
 * What the sharer sees on the main stage while their phone screen is shared (Android and iOS).
 *
 * Instead of a live preview of their own screen, which repeats itself like a tunnel and hides the room, it is a calm
 * panel: what is shared, for how long, and a clear Stop button. Turn it off with `setScreenShareSelfPreview(true)`.
 *
 * @example
 * ```tsx
 * <ScreenShareSelfPanel isDarkMode startedAt={Date.now()} onStop={() => stopSharing()} />
 * ```
 */
const ScreenShareSelfPanel: React.FC<ScreenShareSelfPanelOptions> = ({
  isDarkMode = true,
  startedAt = null,
  onStop,
  sharingLabel = 'Your entire screen',
  detail = 'Everyone in the room can see your screen, including notifications. Switch apps freely; come back here to stop.',
}) => {
  const [, setTick] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [compact, setCompact] = useState(false);
  const pulse = useRef(new Animated.Value(0)).current;
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => {
      mounted.current = false;
      loop.stop();
    };
  }, [pulse]);

  useEffect(() => {
    if (!startedAt) {return undefined;}
    const timer = setInterval(() => setTick((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    const next = height < 260 || width < 300;
    if (next !== compact) {setCompact(next);}
  };

  const handleStop = async () => {
    if (!onStop || stopping) {return;}
    setStopping(true);
    try {
      await onStop();
    } finally {
      if (mounted.current) {setStopping(false);}
    }
  };

  const accent = isDarkMode ? paint('#2DD4BF') : paint('#0D9488');
  const background = isDarkMode ? '#0F1E2A' : '#EEF6F5';
  const textColor = isDarkMode ? '#F1F5F9' : '#0F172A';
  const muted = isDarkMode ? '#94A3B8' : '#475569';
  const card = isDarkMode ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.80)';
  const border = isDarkMode ? paint('rgba(45,212,191,0.20)') : paint('rgba(13,148,136,0.20)');
  const iconSize = compact ? 52 : 72;
  const elapsed = startedAt ? formatElapsed(startedAt) : '';

  return (
    <View
      testID="screen-share-self-panel"
      onLayout={handleLayout}
      style={[styles.container, { backgroundColor: background, padding: compact ? 12 : 20 }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.column}>
          <View style={{ width: iconSize + 18, height: iconSize + 18, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  borderRadius: (iconSize + 18) / 2,
                  backgroundColor: accent,
                  opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.2] }),
                },
              ]}
            />
            <View
              style={{
                width: iconSize,
                height: iconSize,
                borderRadius: iconSize / 2,
                backgroundColor: isDarkMode ? paint('rgba(45,212,191,0.18)') : paint('rgba(13,148,136,0.18)'),
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FontAwesome5 name="desktop" size={iconSize * 0.4} color={accent} />
            </View>
          </View>

          <Text
            accessibilityRole="header"
            style={[styles.title, { color: textColor, fontSize: compact ? 16 : 19, marginTop: compact ? 10 : 16 }]}
          >
            You&apos;re sharing your screen
          </Text>

          <View style={[styles.pill, { backgroundColor: card, borderColor: border }]}>
            <View style={styles.dot} />
            <Text numberOfLines={1} style={[styles.pillText, { color: textColor }]}>
              {elapsed ? `${sharingLabel}  ·  ${elapsed}` : sharingLabel}
            </Text>
          </View>

          {!compact && <Text style={[styles.detail, { color: muted }]}>{detail}</Text>}

          {onStop && (
            <Pressable
              testID="screen-share-self-panel-stop"
              accessibilityRole="button"
              accessibilityLabel="Stop sharing"
              accessibilityState={{ disabled: stopping, busy: stopping }}
              disabled={stopping}
              onPress={handleStop}
              style={({ pressed }) => [
                styles.stopButton,
                {
                  marginTop: compact ? 12 : 18,
                  paddingVertical: compact ? 10 : 14,
                  opacity: stopping ? 0.6 : pressed ? 0.85 : 1,
                },
              ]}
            >
              {stopping ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <FontAwesome5 name="stop-circle" size={16} color="#FFFFFF" />
              )}
              <Text style={styles.stopText}>{stopping ? 'Stopping…' : 'Stop sharing'}</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  column: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
  },
  title: {
    fontWeight: '700',
    textAlign: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '100%',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: STOP_COLOR,
    marginRight: 8,
  },
  pillText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  detail: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: STOP_COLOR,
    borderRadius: 12,
    paddingHorizontal: 22,
  },
  stopText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 8,
  },
});

export default ScreenShareSelfPanel;
