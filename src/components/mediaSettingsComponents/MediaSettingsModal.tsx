// MediaSettingsModal.tsx

import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  Dimensions,
  StyleProp,
  ViewStyle,
} from 'react-native';
import FontAwesome5 from 'react-native-vector-icons/FontAwesome5';
import RNPickerSelect from 'react-native-picker-select'; // Install using: npm install react-native-picker-select
import { switchAudio, SwitchAudioOptions, SwitchAudioParameters } from '../../methods/streamMethods/switchAudio';
import { switchVideo, SwitchVideoOptions, SwitchVideoParameters } from '../../methods/streamMethods/switchVideo';
import { switchVideoAlt, SwitchVideoAltOptions, SwitchVideoAltParameters } from '../../methods/streamMethods/switchVideoAlt';
import { getModalPosition } from '../../methods/utils/getModalPosition';
import { isNativeVirtualBackgroundSupported } from '../../methods/utils/nativeVirtualBackground';
import { createThemedPickerSelectStyles, getModalBodyTheme } from '../../components_modern/core/modalBodyTheme';

/**
 * Parameters for media settings state and device management.
 *
 * @interface MediaSettingsModalParameters
 * @extends SwitchAudioParameters
 * @extends SwitchVideoParameters
 * @extends SwitchVideoAltParameters
 *
 * **Default Devices:**
 * @property {string} userDefaultVideoInputDevice Currently selected video input device ID.
 * @property {string} userDefaultAudioInputDevice Currently selected audio input device ID.
 *
 * **Available Devices:**
 * @property {MediaDeviceInfo[]} videoInputs Enumerated list of camera devices.
 * @property {MediaDeviceInfo[]} audioInputs Enumerated list of microphone devices.
 *
 * **Background Modal:**
 * @property {boolean} isBackgroundModalVisible Flag indicating if the background effect modal is open.
 * @property {(visible: boolean) => void} updateIsBackgroundModalVisible Updates the visibility of the background modal.
 *
 * **Utility:**
 * @property {() => MediaSettingsModalParameters} getUpdatedAllParams Retrieves the latest parameter snapshot for downstream consumers.
 */
export interface MediaSettingsModalParameters extends SwitchAudioParameters, SwitchVideoParameters, SwitchVideoAltParameters {
  userDefaultVideoInputDevice: string;
  videoInputs: MediaDeviceInfo[];
  audioInputs: MediaDeviceInfo[];
  userDefaultAudioInputDevice: string;
  isBackgroundModalVisible: boolean;
  updateIsBackgroundModalVisible: (visible: boolean) => void;

  // mediasfu functions
  getUpdatedAllParams: () => MediaSettingsModalParameters;
  // [key: string]: any;
}

/**
 * Configuration options for the `MediaSettingsModal` component.
 *
 * @interface MediaSettingsModalOptions
 *
 * **Modal Control:**
 * @property {boolean} isMediaSettingsModalVisible Toggles visibility of the media settings modal.
 * @property {() => void} onMediaSettingsClose Callback invoked when the modal should close.
 *
 * **Device Switch Handlers:**
 * @property {(options: SwitchVideoAltOptions) => Promise<void>} [switchCameraOnPress=switchVideoAlt] Handler for flipping between device cameras.
 * @property {(options: SwitchVideoOptions) => Promise<void>} [switchVideoOnPress=switchVideo] Handler for changing the active video input.
 * @property {(options: SwitchAudioOptions) => Promise<void>} [switchAudioOnPress=switchAudio] Handler for changing the active audio input.
 *
 * **State Parameters:**
 * @property {MediaSettingsModalParameters} parameters Current device selections and available devices.
 *
 * **Customization:**
 * @property {'topRight' | 'topLeft' | 'bottomRight' | 'bottomLeft'} [position='topRight'] Modal anchoring position.
 * @property {string} [backgroundColor='#83c0e9'] Background color of the modal surface.
 * @property {StyleProp<ViewStyle>} [style] Additional styling applied to the modal container.
 *
 * **Advanced Render Overrides:**
 * @property {(options: { defaultContent: JSX.Element; dimensions: { width: number; height: number } }) => JSX.Element} [renderContent] Override for the modal content body.
 * @property {(options: { defaultContainer: JSX.Element; dimensions: { width: number; height: number } }) => JSX.Element} [renderContainer] Override for the modal container wrapper.
 */
export interface MediaSettingsModalOptions {
  /**
   * Determines if the media settings modal is visible.
   */
  isMediaSettingsModalVisible: boolean;

  /**
   * Callback function to close the media settings modal.
   */
  onMediaSettingsClose: () => void;

  /**
   * Function to handle camera switch action.
   * @default switchVideoAlt
   */
  switchCameraOnPress?: (options: SwitchVideoAltOptions) => Promise<void>;

  /**
   * Function to handle video input switch action.
   * @default switchVideo
   */
  switchVideoOnPress?: (options: SwitchVideoOptions) => Promise<void>;

  /**
   * Function to handle audio input switch action.
   * @default switchAudio
   */
  switchAudioOnPress?: (options: SwitchAudioOptions) => Promise<void>;

  /**
   * Parameters containing user default devices and available devices.
   */
  parameters: MediaSettingsModalParameters;

  /**
   * Position of the modal on the screen.
   * @default "topRight"
   */
  position?: 'topRight' | 'topLeft' | 'bottomRight' | 'bottomLeft';

  /**
   * Background color of the modal.
   * @default "#83c0e9"
   */
  backgroundColor?: string;

  isDarkMode?: boolean;

  renderMode?: 'modal' | 'sidebar' | 'inline';

  /**
   * Optional custom style for the modal container.
   */
  style?: StyleProp<ViewStyle>;

  /**
   * Custom render function for modal content.
   */
  renderContent?: (options: {
    defaultContent: JSX.Element;
    dimensions: { width: number; height: number };
  }) => JSX.Element;

  /**
   * Custom render function for the modal container.
   */
  renderContainer?: (options: {
    defaultContainer: JSX.Element;
    dimensions: { width: number; height: number };
  }) => JSX.Element;
}

export type MediaSettingsModalType = (options: MediaSettingsModalOptions) => JSX.Element;

/**
 * MediaSettingsModal - Audio/video device selection interface.
 *
 * Offers participants a guided control surface for swapping microphones,
 * cameras, and launching background effects. Designed for quick device
 * management across desktop and mobile with override hooks for bespoke UI.
 *
 * **Key Features:**
 * - Enumerates available audio and video input devices with friendly labels.
 * - Provides camera flip support on mobile via `switchCameraOnPress`.
 * - Integrates background effect modal visibility toggles.
 * - Applies device switches instantly using supplied handler callbacks.
 * - Supports modal placement at any screen corner.
 * - Accepts additional styling through the `style` prop for brand alignment.
 * - Exposes override hooks to replace default content or container markup.
 * - Relies on `getUpdatedAllParams` for up-to-date device inventories.
 *
 * **UI Customization:**
 * Replace via `uiOverrides.mediaSettingsModal` to deliver a tailored media
 * settings panel while continuing to use the provided stream utilities.
 *
 * @component
 * @param {MediaSettingsModalOptions} props Component properties.
 * @returns {JSX.Element} Rendered media settings modal.
 *
 * @example
 * ```tsx
 * // Basic device selection workflow
 * <MediaSettingsModal
 *   isMediaSettingsModalVisible={visible}
 *   onMediaSettingsClose={() => setVisible(false)}
 *   parameters={parameters}
 * />
 * ```
 *
 * @example
 * ```tsx
 * // Custom switch handlers
 * <MediaSettingsModal
 *   isMediaSettingsModalVisible={isOpen}
 *   onMediaSettingsClose={closeModal}
 *   parameters={params}
 *   switchCameraOnPress={handleCameraSwitch}
 *   switchVideoOnPress={handleVideoSwitch}
 *   switchAudioOnPress={handleAudioSwitch}
 * />
 * ```
 *
 * @example
 * ```tsx
 * // uiOverrides integration for branded dialog
 * const MediaSettings = withOverride(uiOverrides.mediaSettingsModal, MediaSettingsModal);
 * <MediaSettings
 *   isMediaSettingsModalVisible={open}
 *   onMediaSettingsClose={close}
 *   parameters={params}
 *   backgroundColor="#1a1a1a"
 *   style={{ borderRadius: 24 }}
 * />
 * ```
 */

const MediaSettingsModal: React.FC<MediaSettingsModalOptions> = ({
  isMediaSettingsModalVisible,
  onMediaSettingsClose,
  switchCameraOnPress = switchVideoAlt,
  switchVideoOnPress = switchVideo,
  switchAudioOnPress = switchAudio,
  parameters,
  position = 'topRight',
  backgroundColor = '#83c0e9',
  isDarkMode,
  renderMode = 'modal',
  style,
  renderContent,
  renderContainer,
}) => {
  const {
    userDefaultVideoInputDevice,
    videoInputs,
    audioInputs,
    userDefaultAudioInputDevice,
    isBackgroundModalVisible,
    updateIsBackgroundModalVisible,
    updateIsMediaSettingsModalVisible,
  } = parameters;

  // Android/iOS builds with the SDK's native module can run blur and image backgrounds.
  const [backgroundsSupported, setBackgroundsSupported] = useState<boolean>(false);
  useEffect(() => {
    let active = true;
    isNativeVirtualBackgroundSupported()
      .then((supported) => { if (active) {setBackgroundsSupported(supported);} })
      .catch((): void => undefined);
    return () => { active = false; };
  }, []);


  const [selectedVideoInput, setSelectedVideoInput] = useState<string>(userDefaultVideoInputDevice);
  const [selectedAudioInput, setSelectedAudioInput] = useState<string>(userDefaultAudioInputDevice);

  const [modalWidth, setModalWidth] = useState<number>(0.8 * Dimensions.get('window').width);

  useEffect(() => {
    const updateDimensions = () => {
      let width = 0.8 * Dimensions.get('window').width;
      if (width > 400) {
        width = 400;
      }
      setModalWidth(width);
    };

    const subscribe = Dimensions.addEventListener('change', updateDimensions);
    // Initial call
    updateDimensions();

    return () => {
      subscribe.remove();
    };
  }, []);

  /**
   * Handles switching the camera.
   */
  const handleSwitchCamera = async () => {
    try {
      await switchCameraOnPress({ parameters });
    } catch (error) {
      console.error('Failed to switch camera:', error);
      // Optionally, implement alert or toast
    }
  };

  /**
   * Handles switching the video input device.
   * @param {string} value - The device ID of the selected video input.
   */
  const handleVideoSwitch = async (value: string) => {
    if (value !== selectedVideoInput) {
      setSelectedVideoInput(value);
      try {
        await switchVideoOnPress({ videoPreference: value, parameters });
      } catch (error) {
        console.error('Failed to switch video input:', error);
        // Optionally, implement alert or toast
      }
    }
  };

  /**
   * Handles switching the audio input device.
   * @param {string} value - The device ID of the selected audio input.
   */
  const handleAudioSwitch = async (value: string) => {
    if (value !== selectedAudioInput) {
      setSelectedAudioInput(value);
      try {
        await switchAudioOnPress({ audioPreference: value, parameters });
      } catch (error) {
        console.error('Failed to switch audio input:', error);
        // Optionally, implement alert or toast
      }
    }
  };

  /**
   * Toggles the virtual background modal visibility.
   */
  const toggleVirtualBackground = () => {
    if (typeof updateIsBackgroundModalVisible !== 'function') {return;}
    // iOS shows one Modal at a time: close this one first when it is a modal.
    if (renderMode === 'modal' && typeof updateIsMediaSettingsModalVisible === 'function') {
      updateIsMediaSettingsModalVisible(false);
      // Let this modal finish closing before the next one presents.
      setTimeout(() => updateIsBackgroundModalVisible(true), 350);
      return;
    }
    updateIsBackgroundModalVisible(!isBackgroundModalVisible);
  };

  const dimensions = { width: modalWidth, height: 0 };
  const theme = getModalBodyTheme(isDarkMode);
  const shouldUseModernTheme = typeof isDarkMode === 'boolean';
  const themedPickerSelectStyles = createThemedPickerSelectStyles(theme);
  const isEmbedded = renderMode === 'sidebar' || renderMode === 'inline';

  if (isEmbedded && !isMediaSettingsModalVisible) {
    return null;
  }

  const renderFieldLabel = (icon: string, label: string) => (
    <View style={styles.labelRow}>
      <View style={[styles.labelIcon, { backgroundColor: theme.badgeBackgroundColor }]}>
        <FontAwesome5 name={icon as any} size={13} color={theme.accentColor} />
      </View>
      <Text style={[styles.label, { color: theme.textColor }]}>{label}</Text>
    </View>
  );

  const defaultContent = (
    <View style={[styles.contentShell, isEmbedded && styles.embeddedContentShell]}>
      {!isEmbedded && (
        <>
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleGroup}>
              <View style={[styles.titleIcon, { backgroundColor: theme.badgeBackgroundColor }]}>
                <FontAwesome5 name="sliders-h" size={14} color={theme.accentColor} />
              </View>
              <Text style={[styles.modalTitle, { color: theme.textColor }]}>Media Settings</Text>
            </View>
            <Pressable
              onPress={onMediaSettingsClose}
              style={styles.btnCloseMediaSettings}
              accessibilityRole="button"
              accessibilityLabel="Close Media Settings Modal"
            >
              <FontAwesome5 name="times" style={[styles.icon, { color: theme.iconColor }]} />
            </Pressable>
          </View>

          <View style={[styles.hr, { borderBottomColor: theme.dividerColor }]} />
        </>
      )}

      <View style={styles.modalBody}>
        <View style={[styles.formGroup, styles.deviceCard, { backgroundColor: theme.rowBackgroundColor, borderColor: theme.borderColor }]}>
          {renderFieldLabel('camera', 'Camera')}
          <RNPickerSelect
            onValueChange={(value: string) => handleVideoSwitch(value)}
            items={videoInputs.map((input) => ({
              label: input.label || `Camera ${input.deviceId}`,
              value: input.deviceId,
            }))}
            value={selectedVideoInput || ''}
            style={themedPickerSelectStyles}
            placeholder={{ label: 'Select a camera...', value: '' }}
            useNativeAndroidPickerStyle={false}
          />
        </View>

        <View style={[styles.sep, { backgroundColor: theme.dividerColor }]} />

        <View style={[styles.formGroup, styles.deviceCard, { backgroundColor: theme.rowBackgroundColor, borderColor: theme.borderColor }]}>
          {renderFieldLabel('microphone', 'Microphone')}
          <RNPickerSelect
            onValueChange={(value: string) => handleAudioSwitch(value)}
            items={audioInputs.map((input) => ({
              label: input.label || `Microphone ${input.deviceId}`,
              value: input.deviceId,
            }))}
            value={selectedAudioInput || ''}
            style={themedPickerSelectStyles}
            placeholder={{ label: 'Select a microphone...', value: '' }}
            useNativeAndroidPickerStyle={false}
          />
        </View>

        <View style={[styles.sep, { backgroundColor: theme.dividerColor }]} />

        <View style={styles.formGroup}>
          <Pressable
            onPress={handleSwitchCamera}
            style={[styles.switchCameraButton, { backgroundColor: theme.buttonBackgroundColor, borderColor: theme.accentColor }]}
            accessibilityRole="button"
            accessibilityLabel="Switch Camera"
          >
            <FontAwesome5 name="sync-alt" size={14} color={theme.buttonTextColor} />
            <Text style={[styles.switchCameraButtonText, { color: theme.buttonTextColor }]}>Switch Camera</Text>
          </Pressable>
        </View>

        {backgroundsSupported && typeof updateIsBackgroundModalVisible === 'function' && (
          <View style={styles.formGroup}>
            <Pressable
              onPress={toggleVirtualBackground}
              style={[styles.switchCameraButton, { backgroundColor: theme.buttonBackgroundColor, borderColor: theme.accentColor }]}
              accessibilityRole="button"
              accessibilityLabel="Virtual Background"
            >
              <FontAwesome5 name="image" size={14} color={theme.buttonTextColor} />
              <Text style={[styles.switchCameraButtonText, { color: theme.buttonTextColor }]}>Virtual Background</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );

  const content = renderContent
    ? renderContent({ defaultContent, dimensions })
    : defaultContent;

  const defaultContainer = (
    <Modal
      transparent
      animationType="fade"
      visible={isMediaSettingsModalVisible}
      onRequestClose={onMediaSettingsClose}
    >
      <View style={[styles.modalContainer, getModalPosition({ position })]}>
        <View style={[styles.modalContent, { backgroundColor, width: modalWidth }, shouldUseModernTheme ? { borderColor: theme.borderColor } : null, style]}>
          {content}
        </View>
      </View>
    </Modal>
  );

  if (isEmbedded) {
    return (
      <View style={[styles.embeddedContainer, { borderColor: theme.borderColor }, style]}>
        {content}
      </View>
    );
  }

  return renderContainer
    ? (renderContainer({ defaultContainer, dimensions }) as JSX.Element)
    : defaultContainer;
};

export default MediaSettingsModal;

/**
 * Stylesheet for the MediaSettingsModal component.
 */
const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  modalContent: {
    minHeight: 360,
    backgroundColor: '#83c0e9',
    borderRadius: 10,
    padding: 12,
    maxHeight: '72%',
    maxWidth: '80%',
    overflow: 'scroll',
    borderWidth: 2,
    borderColor: 'black',
    // Shadow for iOS
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    // Elevation for Android
    elevation: 9,
    zIndex: 9,
  },

  embeddedContainer: {
    flex: 1,
    width: '100%',
  },

  contentShell: {
    flex: 1,
  },

  embeddedContentShell: {
    paddingTop: 2,
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },

  modalTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  } as any,

  titleIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'black',
  },

  btnCloseMediaSettings: {
    padding: 5,
  },

  icon: {
    fontSize: 20,
    color: 'black',
  },

  hr: {
    borderBottomColor: 'black',
    borderBottomWidth: 1,
    marginVertical: 15,
  },

  modalBody: {
    padding: 4,
  },

  formGroup: {
    marginBottom: 14,
  },

  deviceCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },

  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  } as any,

  labelIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  label: {
    fontSize: 14,
    color: 'black',
    fontWeight: '800',
  },

  picker: {
    backgroundColor: 'white',
    borderRadius: 5,
    padding: 10,
  },

  switchCameraButton: {
    backgroundColor: '#8cd3ff',
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },

  switchCameraButtonText: {
    color: 'black',
    fontSize: 14,
    fontWeight: '800',
  },

  virtualBackgroundButton: {
    backgroundColor: '#8cd3ff',
    padding: 10,
    borderRadius: 5,
    alignItems: 'center',
  },

  virtualBackgroundButtonText: {
    color: 'black',
    fontSize: 16,
  },

  sep: {
    height: 1,
    backgroundColor: '#ffffff',
    marginBottom: 14,
  },
});

/**
 * Stylesheet for the RNPickerSelect component.
 */
const pickerSelectStyles = StyleSheet.create({
  inputIOS: {
    fontSize: 16,
    paddingVertical: 12,
    paddingHorizontal: 5,
    borderWidth: 1,
    borderColor: 'gray',
    borderRadius: 4,
    color: 'black',
    paddingRight: 30, // To ensure the text is never behind the icon
    backgroundColor: 'white',
  },
  inputAndroid: {
    fontSize: 16,
    paddingHorizontal: 5,
    paddingVertical: 8,
    borderWidth: 0.5,
    borderColor: 'purple',
    borderRadius: 8,
    color: 'black',
    paddingRight: 30, // To ensure the text is never behind the icon
    backgroundColor: 'white',
    marginVertical: 5,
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
