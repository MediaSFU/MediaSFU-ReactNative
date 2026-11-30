import React, { useEffect, useRef } from 'react';
import { NativeModules, Platform, StyleSheet, View, findNodeHandle } from 'react-native';
import { registerBroadcastPicker } from '../../consumers/nativeScreenCapture';

let PickerView: React.ComponentType<any> | null | undefined;

const loadPickerView = (): React.ComponentType<any> | null => {
  if (PickerView !== undefined) {return PickerView;}
  PickerView = null;
  if (Platform.OS !== 'ios' || !(NativeModules as any).WebRTCModule) {return PickerView;}
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    PickerView = require('react-native-webrtc').ScreenCapturePickerView ?? null;
  } catch {
    PickerView = null;
  }
  return PickerView;
};

/**
 * Holds the hidden iOS broadcast picker (`RPSystemBroadcastPickerView`) that screen sharing opens. Renders nothing on
 * Android and web. The prebuilt Mediasfu* rooms mount it; a custom UI built on the headless hook mounts it once.
 *
 * @example
 * ```tsx
 * <NativeScreenCaptureHost />
 * ```
 */
const NativeScreenCaptureHost: React.FC = () => {
  const ref = useRef<any>(null);
  const Picker = loadPickerView();

  useEffect(() => {
    if (!Picker) {return undefined;}
    const present = () => {
      const manager = (NativeModules as any).ScreenCapturePickerViewManager;
      const tag = findNodeHandle(ref.current);
      if (!manager?.show || tag == null) {return false;}
      manager.show(tag);
      return true;
    };
    registerBroadcastPicker(present);
    return () => registerBroadcastPicker(null);
  }, [Picker]);

  if (!Picker) {return null;}
  return (
    <View pointerEvents="none" style={styles.hidden} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Picker ref={ref} style={styles.picker} />
    </View>
  );
};

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', left: -10, top: -10 },
  picker: { width: 1, height: 1 },
});

export default NativeScreenCaptureHost;
export { NativeScreenCaptureHost };
