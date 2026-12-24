import React from 'react';
import ControlButtonsComponentTouch, { ControlButtonsComponentTouchOptions } from '../../components/displayComponents/ControlButtonsComponentTouch';
import { getModernColors, resolveIsDarkMode } from '../core/modernTheme';
import { useRoomLook } from '../core/roomLook';

export type ModernControlButtonsComponentTouchOptions = ControlButtonsComponentTouchOptions & { isDarkMode?: boolean };

/** The signal colors of a room with `config`: on and off as everywhere else in it. */
const TONES: Record<string, string> = { green: '#22c55e', red: '#ef4444' };

export const ModernControlButtonsComponentTouch: React.FC<ModernControlButtonsComponentTouchOptions> = (props) => {
  const hasLightModeAction = props.buttons.some((button) => button.name === 'Light Mode');
  const hasDarkModeAction = props.buttons.some((button) => button.name === 'Dark Mode');
  const look = useRoomLook();
  const isDarkMode = look?.isDarkMode ?? (hasLightModeAction ? true : hasDarkModeAction ? false : resolveIsDarkMode(props));
  const colors = getModernColors(isDarkMode);
  const normalize = (value: string | undefined, fallback: string) => (look && value && TONES[value]) || (
    isDarkMode && value === 'black' ? fallback : value ?? fallback
  );

  return (
    <ControlButtonsComponentTouch
      {...props}
      buttonStyle={look ? { minWidth: 46, minHeight: 46, borderRadius: 23, padding: 8, marginHorizontal: 8, justifyContent: 'center' } : props.buttonStyle}
      buttons={props.buttons.filter((button) => button.show !== false).map((button) => ({
        ...button,
        activeColor: normalize(button.activeColor, colors.invertedText),
        inActiveColor: normalize(button.inActiveColor, colors.text),
        color: normalize(button.color, colors.text),
        backgroundColor: button.backgroundColor ?? {
          default: look ? colors.surface : button.active ? colors.accent : colors.surface,
          pressed: colors.accentSoft,
        },
      }))}
    />
  );
};

export default ModernControlButtonsComponentTouch;