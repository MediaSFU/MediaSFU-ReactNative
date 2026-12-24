import { createContext, useContext } from 'react';
import { Platform, ViewStyle } from 'react-native';
import type { ImageSourcePropType } from 'react-native';

/** What the parts of a room with `config` need to know. A room without `config` gives none, and looks as it always did. */
export interface RoomLook {
  isDarkMode: boolean;
  logo?: string | ImageSourcePropType;
}

export const RoomLookContext = createContext<RoomLook | null>(null);

export const useRoomLook = (): RoomLook | null => useContext(RoomLookContext);

/** A gradient behind a view. Where the phone can't draw one, the plain background color stays. */
export const gradient = (css: string): ViewStyle =>
  (Platform.OS === 'web' ? { backgroundImage: css } : { experimental_backgroundImage: css }) as unknown as ViewStyle;
