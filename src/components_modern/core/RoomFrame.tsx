import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RoomLook } from './roomLook';

/** Keeps a room between the notch and the home bar, and measures the space that is left for it. */
const InsetFrame: React.FC<{ inset: boolean; onLayout: (event: LayoutChangeEvent) => void; children: React.ReactNode }> = ({ inset, onLayout, children }) => {
  const edge = useSafeAreaInsets();
  return (
    <View style={[styles.fill, inset ? { paddingTop: edge.top, paddingBottom: edge.bottom, paddingLeft: edge.left, paddingRight: edge.right } : null]}>
      <View style={styles.fill} onLayout={onLayout}>{children}</View>
    </View>
  );
};

/** A room without `config` has no frame: its children stay where they were. */
export const RoomFrame: React.FC<{
  look: RoomLook | null;
  inset: boolean;
  onLayout: (event: LayoutChangeEvent) => void;
  children: React.ReactNode;
}> = ({ look, inset, onLayout, children }) =>
  (look ? <InsetFrame inset={inset} onLayout={onLayout}>{children}</InsetFrame> : <>{children}</>);

/** Moves what is in it above the keyboard, wherever on the screen it starts. */
export const KeyboardSpace: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const place = useRef<View>(null);
  const [above, setAbove] = useState(0);
  return (
    // The keyboard is measured from the top of the screen, and this may start lower.
    <View ref={place} style={styles.fill} onLayout={() => place.current?.measureInWindow?.((_x, y) => setAbove(y || 0))}>
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={above} style={styles.fill}>{children}</KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({ fill: { flex: 1, minHeight: 0 } });
