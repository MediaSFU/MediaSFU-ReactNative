import React from 'react';
import { ActivityIndicator, Modal, Text, View, StyleSheet } from 'react-native';
import LoadingModal, { LoadingModalOptions } from '../../components/displayComponents/LoadingModal';
import { getModernColors, getModernModalCardStyle, resolveIsDarkMode } from '../core/modernTheme';
import { paint } from '../core/roomColors';
import { useRoomLook } from '../core/roomLook';

export type ModernLoadingModalOptions = LoadingModalOptions & { isDarkMode?: boolean; parameters?: any };

export const ModernLoadingModal: React.FC<ModernLoadingModalOptions> = (props) => {
  const look = useRoomLook();
  const isDarkMode = look?.isDarkMode ?? resolveIsDarkMode(props);
  const colors = getModernColors(isDarkMode);

  return (
    <LoadingModal
      {...props}
      backgroundColor={props.backgroundColor ?? (isDarkMode ? paint('rgba(15, 23, 42, 0.46)') : paint('rgba(15, 23, 42, 0.22)'))}
      displayColor={props.displayColor ?? colors.accent}
      {...(look && !props.renderContainer ? {
        renderContainer: () => (
          <Modal transparent animationType="fade" visible onRequestClose={() => undefined}>
            <View style={[styles.over, { backgroundColor: paint('rgba(2, 6, 23, 0.5)') }]}>
              <View style={[styles.content, getModernModalCardStyle(isDarkMode)]}>
                <ActivityIndicator size="large" color={colors.accent} />
                <Text style={[styles.text, { color: colors.text }]}>Loading...</Text>
              </View>
            </View>
          </Modal>
        ),
      } : {})}
      renderContent={
        props.renderContent ??
        (() => (
          <View style={[styles.content, getModernModalCardStyle(isDarkMode)]}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.text, { color: colors.text }]}>Loading...</Text>
          </View>
        ))
      }
    />
  );
};

const styles = StyleSheet.create({
  over: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: {
    minWidth: 180,
    paddingVertical: 22,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    marginTop: 10,
    fontSize: 15,
    fontWeight: '700',
  },
});

export default ModernLoadingModal;