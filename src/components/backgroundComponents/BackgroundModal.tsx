import React from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { getModalBodyTheme } from '../../components_modern/core/modalBodyTheme';
import { getModalPosition } from '../../methods/utils/getModalPosition';
import NativeBackgroundPicker, { BackgroundImageOption } from './NativeBackgroundPicker';
import { paintStyles } from '../../components_modern/core/roomColors';

interface BackgroundModalProps {
  isBackgroundModalVisible?: boolean;
  onBackgroundClose?: () => void;
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
  parameters?: any;
  isDarkMode?: boolean;
  position?: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight' | 'center';
  /** Pictures offered as backgrounds (default: the web SDK's six). */
  images?: BackgroundImageOption[];
  /** Blur strength for the Blur tile, 1–25 (default 12). */
  blurRadius?: number;
  renderContainer?: (options: {
    defaultContainer: JSX.Element;
    dimensions: { width: number; height: number };
  }) => React.ReactNode;
}

const BackgroundModal: React.FC<BackgroundModalProps> = ({
  isBackgroundModalVisible = false,
  onBackgroundClose,
  backgroundColor,
  style,
  parameters,
  isDarkMode,
  position = 'center',
  images,
  blurRadius,
  renderContainer,
}) => {
  const styles = paintStyles(sheet);
  if (!isBackgroundModalVisible) {
    return null;
  }

  const theme = getModalBodyTheme(isDarkMode);
  const dimensions = { width: 420, height: 460 };

  const defaultContainer = (
    <Modal visible={isBackgroundModalVisible} transparent animationType="fade" onRequestClose={onBackgroundClose}>
      <View style={[styles.modalOverlay, getModalPosition({ position })]}>
        <View style={[styles.container, backgroundColor ? { backgroundColor } : null, { borderColor: theme.borderColor }, style]}>
          <Text style={[styles.text, styles.title, { color: theme.textColor }]}>Background</Text>
          <NativeBackgroundPicker
            parameters={parameters}
            images={images}
            blurRadius={blurRadius}
            colors={{
              text: theme.textColor,
              muted: theme.mutedTextColor,
              tile: theme.rowBackgroundColor,
              border: theme.borderColor,
              accent: theme.accentColor,
              accentSoft: theme.badgeBackgroundColor,
            }}
          />
          <TouchableOpacity onPress={onBackgroundClose} style={[styles.button, { backgroundColor: theme.buttonBackgroundColor }]}>
            <Text style={[styles.buttonText, { color: theme.buttonTextColor }]}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return renderContainer
    ? (renderContainer({ defaultContainer, dimensions }) as JSX.Element)
    : defaultContainer;
};

const sheet = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  container: {
    width: '88%',
    maxWidth: 420,
    minHeight: 240,
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 1,
    padding: 20,
  },
  text: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
  },
  title: {
    fontWeight: '700',
    marginBottom: 12,
  },
  button: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#475569'
  },
  buttonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600'
  },
});

export default BackgroundModal;
