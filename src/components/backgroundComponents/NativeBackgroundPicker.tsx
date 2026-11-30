import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import { RTCView } from '../../methods/utils/webrtc/webrtc';
import {
  applyNativeVirtualBackground,
  clearNativeVirtualBackground,
  getNativeVirtualBackground,
  isNativeVirtualBackgroundSupported,
} from '../../methods/utils/nativeVirtualBackground';
import { getCachedNativeMediaCapabilities, getNativeMediaCapabilities } from '../../native/mediasfuNative';

/** One picture the user can put behind them. */
export interface BackgroundImageOption {
  /** Shown on the tile. */
  thumbnailUri: string;
  /** Applied to the video (about 1280–1920 px wide is plenty). */
  imageUri: string;
  label?: string;
}

const CDN = 'https://mediasfu.com/images/backgrounds';

/** The same six pictures the web SDK offers. */
export const DEFAULT_BACKGROUND_IMAGES: BackgroundImageOption[] = ['wall', 'wall2', 'shelf', 'clock', 'desert', 'flower']
  .map((name) => ({
    thumbnailUri: `${CDN}/${name}_thumbnail.jpg`,
    imageUri: `${CDN}/${name}_large.jpg`,
    label: name,
  }));

export interface NativeBackgroundPickerColors {
  text: string;
  muted: string;
  tile: string;
  border: string;
  accent: string;
  accentSoft: string;
}

export interface NativeBackgroundPickerProps {
  /** Room parameters: `localStreamVideo` and `showAlert` are used. */
  parameters?: any;
  colors: NativeBackgroundPickerColors;
  /** Pictures to offer (default: the web SDK's six). */
  images?: BackgroundImageOption[];
  /** Blur strength for the "Blur" tile, 1–25 (default 12). */
  blurRadius?: number;
}

type Choice = { kind: 'none' } | { kind: 'blur'; radius: number } | { kind: 'image'; uri: string };

const sameChoice = (a: Choice, b: Choice): boolean => {
  if (a.kind !== b.kind) {return false;}
  if (a.kind === 'image' && b.kind === 'image') {return a.uri === b.uri;}
  if (a.kind === 'blur' && b.kind === 'blur') {return a.radius === b.radius;}
  return true;
};

const currentChoice = (): Choice => {
  const current = getNativeVirtualBackground();
  if (current.mode === 'blur') {return { kind: 'blur', radius: current.blurRadius ?? 12 };}
  if (current.mode === 'image' && current.imageUri) {return { kind: 'image', uri: current.imageUri };}
  return { kind: 'none' };
};

/**
 * Background chooser for Android and iOS: a live preview of the camera with the effect applied, plus None, Blur,
 * Light blur and picture tiles. A choice applies at once and stays for the session (new camera tracks get it too).
 */
const NativeBackgroundPicker: React.FC<NativeBackgroundPickerProps> = ({
  parameters,
  colors,
  images = DEFAULT_BACKGROUND_IMAGES,
  blurRadius = 12,
}) => {
  const [supported, setSupported] = useState<boolean | null>(() => {
    const cached = getCachedNativeMediaCapabilities();
    return cached ? cached.virtualBackground : null;
  });
  const [issue, setIssue] = useState<string | undefined>(undefined);
  const [selected, setSelected] = useState<Choice>(currentChoice);
  const [pending, setPending] = useState<Choice | null>(null);

  const stream = parameters?.getUpdatedAllParams?.()?.localStreamVideo ?? parameters?.localStreamVideo ?? null;
  const streamUrl = useMemo(() => {
    try {
      return stream && typeof stream.toURL === 'function' ? stream.toURL() : null;
    } catch {
      return null;
    }
  }, [stream]);

  useEffect(() => {
    let active = true;
    isNativeVirtualBackgroundSupported().then(async (ok) => {
      if (!active) {return;}
      setSupported(ok);
      if (!ok) {setIssue((await getNativeMediaCapabilities()).virtualBackgroundIssue);}
    });
    return () => { active = false; };
  }, []);

  const choose = async (choice: Choice) => {
    if (pending || sameChoice(choice, selected)) {return;}
    setPending(choice);
    const live = parameters?.getUpdatedAllParams?.()?.localStreamVideo ?? stream;
    let ok = true;
    try {
      if (choice.kind === 'none') {
        await clearNativeVirtualBackground({ stream: live });
      } else if (choice.kind === 'blur') {
        ok = await applyNativeVirtualBackground({ stream: live, options: { mode: 'blur', blurRadius: choice.radius } });
      } else {
        ok = await applyNativeVirtualBackground({ stream: live, options: { mode: 'image', imageUri: choice.uri } });
      }
    } catch {
      ok = false;
    }
    setPending(null);
    if (ok) {
      setSelected(choice);
    } else {
      parameters?.showAlert?.({ message: 'Could not apply that background', type: 'danger', duration: 3000 });
    }
  };

  if (supported === false) {
    return (
      <Text style={[styles.note, { color: colors.muted }]}>
        {issue || 'Virtual backgrounds are not available in this app build.'}
      </Text>
    );
  }
  if (supported === null) {
    return <ActivityIndicator color={colors.accent} style={styles.loading} />;
  }

  const tile = (key: string, choice: Choice, content: React.ReactNode, label: string) => {
    const isSelected = sameChoice(choice, selected);
    const isPending = pending !== null && sameChoice(choice, pending);
    return (
      <Pressable
        key={key}
        onPress={() => choose(choice)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: isSelected, busy: isPending }}
        style={[
          styles.tile,
          { backgroundColor: colors.tile, borderColor: isSelected ? colors.accent : colors.border },
          isSelected && styles.tileSelected,
        ]}
      >
        {content}
        {isPending && (
          <View style={styles.tileBusy}>
            <ActivityIndicator color="#fff" />
          </View>
        )}
      </Pressable>
    );
  };

  const iconTile = (icon: string, label: string) => (
    <View style={styles.iconTile}>
      <FontAwesome5 name={icon} size={18} color={colors.text} />
      <Text style={[styles.tileLabel, { color: colors.text }]} numberOfLines={1}>{label}</Text>
    </View>
  );

  return (
    <View style={styles.root}>
      <View style={[styles.preview, { borderColor: colors.border, backgroundColor: colors.tile }]}>
        {streamUrl && RTCView ? (
          <RTCView streamURL={streamUrl} style={styles.previewVideo} objectFit="cover" mirror zOrder={1} />
        ) : (
          <Text style={[styles.note, { color: colors.muted }]}>
            Turn your camera on to see the preview. Your choice applies when it starts.
          </Text>
        )}
      </View>
      <ScrollView horizontal={false} contentContainerStyle={styles.grid}>
        {tile('none', { kind: 'none' }, iconTile('ban', 'None'), 'No background effect')}
        {tile('blur-light', { kind: 'blur', radius: Math.max(1, Math.round(blurRadius / 2)) }, iconTile('tint', 'Light blur'), 'Light blur')}
        {tile('blur', { kind: 'blur', radius: blurRadius }, iconTile('water', 'Blur'), 'Blur background')}
        {images.map((image, index) => tile(
          `image-${index}`,
          { kind: 'image', uri: image.imageUri },
          <Image source={{ uri: image.thumbnailUri }} style={styles.thumbnail} resizeMode="cover" />,
          `Background ${image.label ?? index + 1}`,
        ))}
      </ScrollView>
      {Platform.OS === 'ios' && (
        <Text style={[styles.hint, { color: colors.muted }]}>Uses on-device person segmentation.</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { width: '100%' },
  loading: { marginVertical: 24 },
  note: { fontSize: 13, textAlign: 'center', paddingHorizontal: 12, paddingVertical: 18 },
  hint: { fontSize: 11, textAlign: 'center', marginTop: 8 },
  preview: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  previewVideo: { width: '100%', height: '100%' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  tile: {
    width: 76,
    height: 56,
    borderRadius: 10,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileSelected: { borderWidth: 2.5 },
  tileBusy: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTile: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  tileLabel: { fontSize: 11, fontWeight: '600' },
  thumbnail: { width: '100%', height: '100%' },
});

export default NativeBackgroundPicker;
export { NativeBackgroundPicker };
