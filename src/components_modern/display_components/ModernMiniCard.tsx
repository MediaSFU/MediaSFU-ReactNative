import React, { useCallback, useMemo, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import type { MiniCardOptions } from '../../components/displayComponents/MiniCard';
import { getModernColors, modernShadow, resolveIsDarkMode } from '../core/modernTheme';
import { paint } from '../core/roomColors';
import { useRoomLook } from '../core/roomLook';
import { stageCardPropsEqual } from './stageCardMemo';

// Display names can be up to 80 characters; keep the tile readable: up to 12 characters, cut at a word when possible.
const fitTileLabel = (label: string): string => {
  if (label.length <= 12) return label;
  const cut = label.lastIndexOf(' ', 12);
  return `${(cut >= 4 ? label.slice(0, cut) : label.slice(0, 11)).trimEnd()}…`;
};

export interface ModernMiniCardOptions extends MiniCardOptions {
  isDarkMode?: boolean;
  backgroundColor?: string;
  showGradientBackground?: boolean;
  showBorder?: boolean;
  size?: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const ModernMiniCardComponent: React.FC<ModernMiniCardOptions> = ({
  initials,
  fontSize = 14,
  textColor,
  customStyle,
  imageSource,
  roundedImage = true,
  imageStyle,
  showVideoIcon = false,
  showAudioIcon = false,
  name,
  customMiniCard,
  parameters,
  style,
  renderContent,
  renderContainer,
  isDarkMode,
  backgroundColor,
  showGradientBackground = true,
  showBorder = true,
  size,
}) => {
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const look = useRoomLook();
  const darkMode = look?.isDarkMode ?? resolveIsDarkMode({ isDarkMode, parameters } as any);
  const colors = getModernColors(darkMode);

  const resolvedLabel = useMemo(() => {
    const rawAvatarLabel = initials?.trim() || name?.trim() || '?';
    return fitTileLabel(rawAvatarLabel);
  }, [initials, name]);

  const resolvedTextColor = useMemo(
    () => (look ? getModernColors(false).onAccent : textColor ?? colors.invertedText),
    [look, colors.invertedText, textColor],
  );

  const avatarSize = useMemo(() => {
    if (typeof size === 'number' && size > 0) {
      return clamp(size, 32, 140);
    }

    if (!dimensions.width || !dimensions.height) {
      return 72;
    }

    const room = Math.min(dimensions.width, dimensions.height);
    return look ? clamp(room * 0.42, 56, 132) : clamp(room * 0.72, 32, 140);
  }, [dimensions.height, dimensions.width, look, size]);

  const resolvedFontSize = useMemo(() => {
    const baseSize = typeof size === 'number' && size > 0 ? size : avatarSize;
    const widthFit = (look ? baseSize * 0.8 : baseSize) / Math.max(resolvedLabel.length * (look ? 0.64 : 0.58), 1);
    const heightFit = baseSize * 0.28;
    return Math.max(10, Math.min(fontSize, Math.floor(widthFit), Math.floor(heightFit)));
  }, [avatarSize, fontSize, look, resolvedLabel.length, size]);

  const badgeIconSize = useMemo(
    () => clamp(Math.round(avatarSize * 0.15), 10, 14),
    [avatarSize],
  );

  const haloSize = avatarSize + 18;
  const circleBackgroundColor = look ? getModernColors(false).accentFill : backgroundColor ?? (darkMode ? colors.surfaceMuted : colors.surfaceStrong);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setDimensions((current) => {
      if (current.width === width && current.height === height) {
        return current;
      }

      return { width, height };
    });
  }, []);

  const defaultContent = customMiniCard ? (
    customMiniCard({
      initials: resolvedLabel,
      fontSize: resolvedFontSize,
      textColor: resolvedTextColor,
      customStyle,
      imageSource,
      roundedImage,
      imageStyle,
      showVideoIcon,
      showAudioIcon,
      name,
      parameters,
      style,
    })
  ) : (
    <View style={styles.contentShell}>
      {roundedImage && !look && (
        <View
          pointerEvents="none"
          style={[
            styles.avatarHalo,
            {
              width: haloSize,
              height: haloSize,
              borderRadius: haloSize / 2,
              backgroundColor: darkMode ? colors.accentSoft : paint('rgba(37, 99, 235, 0.16)'),
            },
          ]}
        />
      )}

      <View
        style={[
          styles.avatarFrame,
          roundedImage ? styles.roundedFrame : styles.squareFrame,
          roundedImage
            ? {
                width: avatarSize,
                height: avatarSize,
                borderRadius: avatarSize / 2,
              }
            : styles.fillFrame,
          {
            backgroundColor: circleBackgroundColor,
            borderColor: showBorder
              ? darkMode
                ? 'rgba(255, 255, 255, 0.16)'
                : colors.borderStrong
              : 'transparent',
          },
          look ? styles.flat : null,
        ]}
      >
        {!imageSource && showGradientBackground && !look && (
          <View
            pointerEvents="none"
            style={[
              styles.gradientUnderlay,
              {
                backgroundColor: darkMode ? colors.accent : colors.accentAlt,
                opacity: 0.22,
              },
            ]}
          />
        )}
        <View
          pointerEvents="none"
          style={[
            styles.glassSheen,
            {
              backgroundColor: look ? 'transparent' : darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.42)',
            },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.bottomTint,
            {
              backgroundColor: look ? 'transparent' : darkMode ? paint('rgba(2, 6, 23, 0.22)') : paint('rgba(37, 99, 235, 0.10)'),
            },
          ]}
        />

        {imageSource ? (
          <Image
            source={{ uri: imageSource }}
            style={[
              styles.avatarImage,
              roundedImage ? { borderRadius: avatarSize / 2 } : null,
              imageStyle,
            ]}
            resizeMode="cover"
          />
        ) : (
          <Text
            style={[
              styles.avatarLabel,
              {
                fontSize: resolvedFontSize,
                color: resolvedTextColor,
                textShadowColor: look ? 'transparent' : darkMode ? paint('rgba(15, 23, 42, 0.45)') : 'rgba(255, 255, 255, 0.55)',
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
          >
            {resolvedLabel}
          </Text>
        )}
      </View>

      {(showVideoIcon || showAudioIcon) && (
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: darkMode ? paint('rgba(2, 6, 23, 0.72)') : 'rgba(255, 255, 255, 0.94)',
              borderColor: colors.border,
            },
          ]}
        >
          {showVideoIcon ? (
            <FontAwesome5 name="video" size={badgeIconSize} color={darkMode ? colors.invertedText : colors.text} />
          ) : null}
          {showAudioIcon ? (
            <FontAwesome5
              name="microphone"
              size={badgeIconSize}
              color={darkMode ? colors.invertedText : colors.text}
              style={showVideoIcon ? styles.statusIconGap : null}
            />
          ) : null}
        </View>
      )}
    </View>
  );

  const content = renderContent
    ? renderContent({ defaultContent, dimensions })
    : defaultContent;

  const defaultContainer = (
    <View
      style={[
        styles.container,
        customStyle,
        // A tile of the stage: the same edge as every other card, not a black one.
        look && !size ? { backgroundColor: colors.mediaTileAlt, borderColor: colors.border, borderWidth: 1, borderRadius: 16 } : null,
        style,
      ]}
      onLayout={handleLayout}
      accessibilityRole="image"
      accessibilityLabel={name || resolvedLabel}
    >
      {content}
    </View>
  );

  return renderContainer
    ? (renderContainer({ defaultContainer, dimensions }) as JSX.Element)
    : defaultContainer;
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    minWidth: 0,
    minHeight: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  contentShell: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarHalo: {
    position: 'absolute',
    ...modernShadow,
  },
  avatarFrame: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
    ...modernShadow,
  },
  // No shadow of ours in a room with `config`: the edge of the card would cut it.
  flat: { shadowOpacity: 0, elevation: 0, boxShadow: 'none', borderWidth: 0 } as object,
  roundedFrame: {
    maxWidth: '82%',
    maxHeight: '82%',
  },
  squareFrame: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  fillFrame: {
    width: '100%',
    height: '100%',
  },
  gradientUnderlay: {
    position: 'absolute',
    inset: 0,
  },
  glassSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '46%',
  },
  bottomTint: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '52%',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarLabel: {
    fontWeight: '800',
    maxWidth: '84%',
    textAlign: 'center',
  },
  statusBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusIconGap: {
    marginLeft: 6,
  },
});

export const ModernMiniCard = React.memo(ModernMiniCardComponent, stageCardPropsEqual);
ModernMiniCard.displayName = 'ModernMiniCard';

export default ModernMiniCard;
