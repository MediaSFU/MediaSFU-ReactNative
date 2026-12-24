import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PreJoinPage from '../../components/miscComponents/PreJoinPage';
import type { PreJoinForm, PreJoinPageOptions } from '../../components/miscComponents/PreJoinPage';
import { KeyboardSpace } from '../core/RoomFrame';
import { getModernColors } from '../core/modernTheme';
import { mixColors, withAlpha } from '../core/roomColors';
import { gradient, useRoomLook } from '../core/roomLook';
import { RoomLogo } from './RoomPanel';

const KINDS = [['conference', 'Conference'], ['webinar', 'Webinar'], ['broadcast', 'Broadcast'], ['chat', 'Chat']] as const;
const OUR_LOGO = 'https://mediasfu.com/images/logo192.png';

const Field: React.FC<TextInputProps & { dark: boolean }> = ({ dark, ...input }) => {
  const [focused, setFocused] = useState(false);
  const colors = getModernColors(dark);
  return (
    <TextInput
      autoCapitalize="none"
      autoCorrect={false}
      accessibilityLabel={input.placeholder}
      placeholderTextColor={dark ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)'}
      {...input}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.field,
        { color: colors.text, backgroundColor: dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.9)' },
        { borderColor: focused ? colors.accent : dark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.15)' },
        Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
      ]}
    />
  );
};

/** The strong blue of the light palette, or your accent: text can be read on it in both themes. */
const fill = () => { const { accentFill, onAccent } = getModernColors(false); return { accentFill, onAccent }; };

const Form: React.FC<{ form: PreJoinForm; logo: React.ComponentProps<typeof RoomLogo>['logo']; dark: boolean }> = ({ form, logo, dark }) => {
  const colors = { ...getModernColors(dark), ...fill() };
  const edge = useSafeAreaInsets();
  const { values, set } = form;
  const glow = mixColors(colors.roomBackground, colors.accentFill, dark ? 0.22 : 0.12);
  const from = dark ? colors.roomBackground : glow;
  const to = dark ? glow : colors.roomBackground;
  return (
    <View style={[styles.page, { backgroundColor: colors.roomBackground }, gradient(`linear-gradient(135deg, ${from} 0%, ${to} 100%)`)]}>
      <KeyboardSpace>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scroll, { paddingTop: edge.top + 20, paddingBottom: edge.bottom + 20 }]}
        >
          <View
            style={[styles.card, {
              backgroundColor: dark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(255, 255, 255, 0.72)',
              borderColor: dark ? 'rgba(255, 255, 255, 0.12)' : withAlpha(colors.accentFill, 0.16),
            }]}
          >
            <RoomLogo logo={logo} height={64} />
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{form.isCreateMode ? 'Create a Room' : 'Join a Room'}</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {form.isCreateMode ? 'Start a new session with your audience.' : 'Enter the meeting ID to connect.'}
            </Text>
            <Field dark={dark} placeholder="Display Name (2-10 characters)" value={values.name} onChangeText={set.name} maxLength={10} editable={!form.busy} />
            {form.isCreateMode ? (
              <>
                <Field dark={dark} placeholder="Duration (minutes)" value={values.duration} onChangeText={set.duration} keyboardType="number-pad" editable={!form.busy} />
                <Field dark={dark} placeholder="Capacity (max participants)" value={values.capacity} onChangeText={set.capacity} keyboardType="number-pad" editable={!form.busy} />
                <View accessibilityRole="radiogroup" style={styles.kinds}>
                  {KINDS.map(([kind, label]) => {
                    const chosen = values.eventType === kind;
                    return (
                      <Pressable
                        key={kind}
                        accessibilityRole="radio"
                        accessibilityLabel={label}
                        accessibilityState={{ checked: chosen }}
                        onPress={() => set.eventType(kind)}
                        style={[styles.kind, {
                          backgroundColor: chosen ? colors.accentFill : 'transparent',
                          borderColor: chosen ? colors.accentFill : dark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.15)',
                        }]}
                      >
                        <Text style={[styles.kindText, { color: chosen ? colors.onAccent : colors.text }]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : (
              <Field dark={dark} placeholder="Meeting ID" value={values.eventID} onChangeText={set.eventID} editable={!form.busy} returnKeyType="go" onSubmitEditing={form.submit} />
            )}
            {form.error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{form.error}</Text> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={form.isCreateMode ? 'Create Room' : 'Join Room'}
              accessibilityState={{ disabled: form.busy }}
              disabled={form.busy}
              onPress={form.submit}
              style={({ pressed }) => [styles.submit, { backgroundColor: colors.accentFill, opacity: form.busy ? 0.7 : pressed ? 0.82 : 1 }]}
            >
              <Text style={[styles.submitText, { color: colors.onAccent }]}>
                {form.busy ? 'Please wait...' : form.isCreateMode ? 'Create Room' : 'Join Room'}
              </Text>
            </Pressable>
            <Text style={[styles.or, { color: dark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.55)' }]}>OR</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={form.isCreateMode ? 'Switch to Join Mode' : 'Switch to Create Mode'}
              disabled={form.busy}
              onPress={form.toggleMode}
              style={({ pressed }) => [styles.toggle, { borderColor: colors.borderStrong, backgroundColor: pressed ? colors.accentSoft : 'transparent' }]}
            >
              <Text style={[styles.toggleText, { color: colors.accent }]}>{form.isCreateMode ? 'Switch to Join Mode' : 'Switch to Create Mode'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardSpace>
    </View>
  );
};

/** The Create / Join form in the look of a room with `config`. The work behind it is the PreJoinPage's own. */
export const RoomFormPage: React.FC<PreJoinPageOptions> = (props) => {
  const look = useRoomLook();
  return (
    <PreJoinPage
      {...props}
      renderForm={(form) => <Form form={form} dark={look?.isDarkMode ?? true} logo={look?.logo ?? props.parameters.imgSrc ?? OUR_LOGO} />}
    />
  );
};

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  card: { width: '100%', maxWidth: 420, paddingHorizontal: 26, paddingVertical: 32, borderRadius: 24, borderWidth: 1, alignItems: 'center' },
  title: { marginTop: 22, fontSize: 26, lineHeight: 32, fontWeight: '700', textAlign: 'center' },
  subtitle: { marginTop: 8, marginBottom: 20, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  field: { width: '100%', minHeight: 46, marginBottom: 10, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1, fontSize: 16 },
  kinds: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  kind: { flexGrow: 1, flexBasis: '46%', minHeight: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  kindText: { fontSize: 15, fontWeight: '600' },
  error: { marginTop: 4, marginBottom: 6, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  submit: { width: '100%', minHeight: 52, marginTop: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  submitText: { fontSize: 16, fontWeight: '600' },
  or: { marginVertical: 18, fontSize: 14, fontWeight: '600' },
  toggle: { minHeight: 44, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  toggleText: { fontSize: 14, fontWeight: '600' },
});
