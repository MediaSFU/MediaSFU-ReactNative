import React from 'react';
import ControlButtonsComponent, { ControlButtonsComponentOptions } from '../../components/displayComponents/ControlButtonsComponent';
import { getModernColors, resolveIsDarkMode } from '../core/modernTheme';
import { paint } from '../core/roomColors';
import { useRoomLook } from '../core/roomLook';

export type ModernControlButtonsComponentOptions = ControlButtonsComponentOptions & { isDarkMode?: boolean };

/** The signal colors of a room with `config`: on and off as everywhere else in it. */
const TONES: Record<string, string> = { green: '#22c55e', red: '#ef4444' };

export const ModernControlButtonsComponent: React.FC<ModernControlButtonsComponentOptions> = (props) => {
  const hasLightModeAction = props.buttons.some((button) => button.name === 'Light Mode');
  const hasDarkModeAction = props.buttons.some((button) => button.name === 'Dark Mode');
  const look = useRoomLook();
  const isDarkMode = look?.isDarkMode ?? (hasLightModeAction ? true : hasDarkModeAction ? false : resolveIsDarkMode(props));
  const colors = getModernColors(isDarkMode);
  const normalize = (value: string | undefined, fallback: string) => (look && value && TONES[value]) || (
    isDarkMode && value === 'black' ? fallback : value ?? fallback
  );

  return (
    <ControlButtonsComponent
      {...props}
      buttonBackgroundColor={props.buttonBackgroundColor ?? {
        default: isDarkMode ? 'rgba(255,255,255,0.08)' : paint('rgba(15, 23, 42, 0.08)'),
        pressed: colors.accentSoft,
      }}
      buttons={props.buttons.filter((button) => button.show !== false).map((button) => ({
        ...button,
        activeColor: normalize(button.activeColor, colors.invertedText),
        inActiveColor: normalize(button.inActiveColor, colors.text),
        color: normalize(button.color, colors.text),
        backgroundColor: button.backgroundColor ?? {
          default: look ? 'transparent' : button.active ? colors.accent : colors.surface,
          pressed: colors.accentSoft,
        },
      }))}
      buttonsContainerStyle={[
        {
          padding: 6,
          borderRadius: 18,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        },
        props.buttonsContainerStyle,
        // One bar along the lower edge, as wide as the room.
        look ? { marginTop: 0, marginBottom: 0, borderRadius: 0, borderWidth: 0, borderTopWidth: 1, paddingVertical: 9, paddingHorizontal: 10, backgroundColor: colors.surface } : null,
      ] as any}
    />
  );
};

export default ModernControlButtonsComponent;