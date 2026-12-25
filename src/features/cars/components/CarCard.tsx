import { Pressable, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import type { Car } from '@/utils/api';
import { formatKr, formatSeats, formatWalk } from '@/utils/format';
import { CarIllustration } from './CarIllustration';

export interface CarCardProps {
  car: Car;
  /** The "View car" button is dark (default) or outlined (when another action is the primary one on screen). */
  primary?: boolean;
  onPress: (car: Car) => void;
  testID?: string;
}

/** Raised result card: car on a tint tile, spec lines, price and a "View car" button. */
export const CarCard = ({ car, primary = true, onPress, testID }: CarCardProps) => {
  const name = `${car.maker} ${car.model}`;
  const specs = `${formatSeats(car.seats)}, ${car.fuel}`;
  const walk = formatWalk(car.walkMinutes, car.distanceMeters);
  const price = formatKr(car.pricePerDay);

  return (
    <Pressable
      testID={testID ?? `car-card-${car.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${specs}, ${walk}, ${price} per day. View car`}
      onPress={() => onPress(car)}
      className="active:opacity-90"
    >
      <Card variant="raised" padded={false}>
        <View className="flex-row gap-3 px-2 py-1.5">
          <View className="h-[124px] w-[124px] items-center justify-center rounded-button bg-tint px-2">
            <CarIllustration variant={car.illustration} accessibilityLabel={`${name} illustration`} />
          </View>
          <View className="min-w-0 flex-1 justify-between">
            <View>
              <AppText variant="subheading" numberOfLines={1}>
                {name}
              </AppText>
              <AppText tone="soft" numberOfLines={1}>
                {specs}
              </AppText>
              <AppText tone="soft" numberOfLines={1}>
                {walk}
              </AppText>
            </View>
            <View className="flex-row flex-wrap items-end justify-between gap-x-2 gap-y-1">
              <View>
                <AppText variant="subheading">{price}</AppText>
                <AppText variant="small" tone="soft">
                  per day
                </AppText>
              </View>
              <View
                className={`min-h-touch shrink-0 flex-row items-center gap-1 rounded-button border-2 px-[10px] ${
                  primary ? 'border-dark bg-dark' : 'border-outline bg-card'
                }`}
              >
                <AppText variant="bodyStrong" tone={primary ? 'inverse' : 'ink'}>
                  View car
                </AppText>
                <Icon name="chevron-right" size={16} tone={primary ? 'inverse' : 'ink'} />
              </View>
            </View>
          </View>
        </View>
      </Card>
    </Pressable>
  );
};
