import React from 'react';
import VideoCard, { VideoCardOptions } from '../../components/displayComponents/VideoCard';
import { getModernColors, resolveIsDarkMode } from '../core/modernTheme';
import { speakingColor } from '../core/roomColors';
import { useRoomLook } from '../core/roomLook';
import { RoomCardFoot, useSpeaking } from './RoomCardParts';
import { stageCardPropsEqual } from './stageCardMemo';

export type ModernVideoCardOptions = VideoCardOptions & { isDarkMode?: boolean };

/** The card of a room with `config`: name and controls at its foot, an edge in the room's colors, lit while the person speaks. */
const RoomVideoCard: React.FC<ModernVideoCardOptions & { dark: boolean }> = ({ dark, ...props }) => {
  const colors = getModernColors(dark);
  const heard = useSpeaking(props);
  const {
    showInfo = true, showControls = true, videoInfoComponent, videoControlsComponent, renderContent,
  } = props;
  const own = !props.customVideoCard && !videoInfoComponent && !videoControlsComponent;
  return (
    <VideoCard
      {...props}
      showInfo={showInfo && !own}
      showControls={showControls && !own}
      backgroundColor={colors.mediaTile}
      barColor={colors.accent}
      textColor={colors.text}
      customStyle={[props.customStyle, { borderRadius: 16, borderWidth: 1, borderColor: heard.speaking ? speakingColor(dark) : colors.border, overflow: 'hidden' }] as any}
      renderContent={(content) => {
        const inside = (
          <>
            {content.defaultContent}
            {own ? <RoomCardFoot {...props} {...heard} dark={dark} showInfo={showInfo} showControls={showControls} /> : null}
          </>
        );
        return renderContent ? renderContent({ ...content, defaultContent: inside }) : inside;
      }}
    />
  );
};

const ModernVideoCardComponent: React.FC<ModernVideoCardOptions> = (props) => {
  const colors = getModernColors(resolveIsDarkMode(props));
  const look = useRoomLook();
  if (look) return <RoomVideoCard {...props} dark={look.isDarkMode} />;

  return (
    <VideoCard
      {...props}
      backgroundColor={!props.backgroundColor || props.backgroundColor === 'transparent' ? colors.mediaTile : props.backgroundColor}
      barColor={props.barColor ?? colors.accent}
      textColor={props.textColor ?? colors.invertedText}
      customStyle={[
        {
          borderRadius: 16,
          borderWidth: 1,
          borderColor: colors.border,
          overflow: 'hidden',
        },
        props.customStyle,
      ] as any}
    />
  );
};

export const ModernVideoCard = React.memo(ModernVideoCardComponent, stageCardPropsEqual);
ModernVideoCard.displayName = 'ModernVideoCard';

export default ModernVideoCard;
