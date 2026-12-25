import { View } from 'react-native';
import Svg, { Line, Polygon, Rect } from 'react-native-svg';
import { AppText, Icon, LinkText } from '@/components/ui';
import { useTheme } from '@/hooks/useTheme';

export interface ZoneMapStripProps {
  zoneName: string;
  place: string;
  onDirections: () => void;
}

/** Card with a small decorative map, the zone pin label and a "Get directions" link (look of the current booking design). */
export const ZoneMapStrip = ({ zoneName, place, onDirections }: ZoneMapStripProps) => {
  const { colors } = useTheme();
  return (
    <View className="rounded-card bg-raised pb-1">
      <View className="overflow-hidden rounded-card border-2 border-outline bg-card">
        <View testID="zone-map-canvas" className="min-h-[96px] items-center justify-start pb-3 pt-[22px]">
          <View className="absolute inset-0" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width="100%" height="100%" viewBox="0 0 358 96" preserveAspectRatio="xMidYMid slice">
              <Rect width="358" height="96" fill={colors.mapLand} />
              <Polygon points="20,43 93,62 88,100 8,100" fill={colors.mapBlock} />
              <Polygon points="167,6 191,4 190,27 167,23" fill={colors.mapBlock} />
              <Polygon points="194,4 254,3 257,27 196,27" fill={colors.mapBlock} />
              <Polygon points="120,58 170,50 172,100 112,100" fill={colors.mapBlock} />
              <Line x1="-5" y1="16" x2="363" y2="88" stroke={colors.mapRoad} strokeWidth="11" />
              <Line x1="113" y1="-5" x2="97" y2="105" stroke={colors.mapRoad} strokeWidth="10" />
              <Line x1="190" y1="-5" x2="172" y2="105" stroke={colors.mapRoad} strokeWidth="8" />
              <Line x1="265" y1="-5" x2="246" y2="105" stroke={colors.mapRoad} strokeWidth="10" />
            </Svg>
          </View>
          <View className="flex-row items-center gap-1.5 rounded-full bg-dark px-4 py-1">
            <Icon name="pin" tone="inverse" size={20} />
            <AppText variant="bodyStrong" tone="inverse">{`${zoneName}, ${place}`}</AppText>
          </View>
        </View>
        <View className="min-h-[52px] flex-row flex-wrap content-center items-center justify-between gap-x-3 border-t border-line px-4">
          <AppText variant="bodyStrong">Drop-off zone</AppText>
          <LinkText icon="navigation" onPress={onDirections} accessibilityLabel={`Get directions to ${zoneName}`}>
            Get directions
          </LinkText>
        </View>
      </View>
    </View>
  );
};
