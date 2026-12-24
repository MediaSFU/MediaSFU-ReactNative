import React from 'react';
import MainContainerComponent, { MainContainerComponentOptions } from '../../components/displayComponents/MainContainerComponent';
import { getModernColors, resolveIsDarkMode } from '../core/modernTheme';
import { useRoomLook } from '../core/roomLook';

export type ModernMainContainerComponentOptions = MainContainerComponentOptions & { isDarkMode?: boolean };

export const ModernMainContainerComponent: React.FC<ModernMainContainerComponentOptions> = (props) => {
  const look = useRoomLook();
  const colors = getModernColors(look?.isDarkMode ?? resolveIsDarkMode(props));

  return (
    <MainContainerComponent
      {...props}
      backgroundColor={props.backgroundColor ?? colors.roomBackground}
      style={[
        {
          backgroundColor: props.backgroundColor ?? colors.roomBackground,
        },
        props.style,
      ] as any}
    />
  );
};

export default ModernMainContainerComponent;