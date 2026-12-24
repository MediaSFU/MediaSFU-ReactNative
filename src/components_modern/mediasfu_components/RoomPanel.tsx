import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getModernColors } from '../core/modernTheme';
import { withAlpha } from '../core/roomColors';
import { gradient } from '../core/roomLook';
import type { RoomConfig } from './roomConfig';

/** Your logo as it is, wide ones too. */
export const RoomLogo: React.FC<{ logo: NonNullable<RoomConfig['logo']>; height: number }> = ({ logo, height }) => (
  <Image
    source={typeof logo === 'string' ? { uri: logo } : logo}
    style={{ width: 210, maxWidth: '100%', height }}
    resizeMode="contain"
    accessibilityIgnoresInvertColors
  />
);

const Turning: React.FC<{ color: string; track: string }> = ({ color, track }) => {
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(turn, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }),
    );
    loop.start();
    return () => loop.stop();
  }, [turn]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return <Animated.View style={[styles.turning, { borderColor: track, borderTopColor: color, transform: [{ rotate }] }]} />;
};

/** The page before and after the room: what is happening, or what went wrong, and one button. */
export const RoomPanel: React.FC<{
  config: RoomConfig;
  title: string;
  text?: string;
  busy?: boolean;
  problem?: boolean;
  button?: string;
  onPress?: () => void;
}> = ({ config, title, text, busy, problem, button, onPress }) => {
  const dark = config.theme !== 'light';
  const colors = getModernColors(dark);
  // The strong blue of the light palette, or your accent: text can be read on it in both themes.
  const { accentFill, onAccent } = getModernColors(false);
  const edge = useSafeAreaInsets();
  return (
    <View
      accessibilityRole={problem ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[
        styles.page,
        { backgroundColor: colors.roomBackground, paddingTop: edge.top + 24, paddingBottom: edge.bottom + 24 },
        gradient(`radial-gradient(120% 90% at 50% 0%, ${withAlpha(accentFill, dark ? 0.24 : 0.12)} 0%, ${withAlpha(accentFill, 0)} 60%)`),
      ]}
    >
      <View style={styles.middle}>
        {config.logo ? <RoomLogo logo={config.logo} height={56} /> : null}
        {busy ? <Turning color={colors.accent} track={withAlpha(accentFill, 0.25)} /> : null}
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text>
        {text ? <Text style={[styles.text, { color: colors.textMuted }]}>{text}</Text> : null}
        {button ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={button}
            onPress={onPress}
            style={({ pressed }) => [styles.button, { backgroundColor: accentFill, opacity: pressed ? 0.82 : 1 }]}
          >
            <Text style={[styles.buttonText, { color: onAccent }]}>{button}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  middle: { width: '100%', maxWidth: 380, alignItems: 'center', gap: 14 },
  turning: { width: 34, height: 34, borderRadius: 17, borderWidth: 3 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '600', textAlign: 'center' },
  text: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
  button: { marginTop: 8, minHeight: 46, paddingHorizontal: 22, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 15, fontWeight: '600' },
});
