import React from 'react';
import FlexibleGrid, { FlexibleGridOptions } from '../../components/displayComponents/FlexibleGrid';
import { getModernColors, resolveIsDarkMode } from '../core/modernTheme';
import { useRoomLook } from '../core/roomLook';

export type ModernFlexibleGridOptions = FlexibleGridOptions & { isDarkMode?: boolean };

export const ModernFlexibleGrid: React.FC<ModernFlexibleGridOptions> = (props) => {
  const look = useRoomLook();
  const colors = getModernColors(look?.isDarkMode ?? resolveIsDarkMode(props));

  return (
    <FlexibleGrid
      {...props}
      backgroundColor={props.backgroundColor ?? colors.roomSurface}
      style={[
        {
          backgroundColor: props.backgroundColor ?? colors.roomSurface,
        },
        props.style,
      ] as any}
    />
  );
};

export default ModernFlexibleGrid;