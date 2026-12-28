import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';

export const INCLUDED_ITEMS = [
  'Insurance for damage and theft',
  '200 km per day',
  'Free to cancel until 1 hour before',
  'Roadside help, day and night',
] as const;

/** "Included in the price" card. */
export const IncludedList = () => (
  <Card testID="included-list" padded={false} className="gap-1 px-4 pb-[10px] pt-3">
    <AppText variant="subheading" accessibilityRole="header">
      Included in the price
    </AppText>
    <View>
      {INCLUDED_ITEMS.map((item) => (
        <View key={item} className="min-h-[28px] flex-row items-center gap-2">
          <Icon name="check" size={20} tone="icon" />
          <AppText className="shrink">{item}</AppText>
        </View>
      ))}
    </View>
  </Card>
);
