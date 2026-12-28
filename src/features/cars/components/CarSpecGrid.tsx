import { View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import type { Car } from '@/utils/api';
import { capitalize, formatBags, formatSeats } from '@/utils/format';

const Spec = ({ icon, text }: { icon: IconName; text: string }) => (
  <View className="w-1/2 flex-row items-center gap-2 py-1 pr-2">
    <Icon name={icon} size={20} tone="icon" />
    <AppText className="shrink">{text}</AppText>
  </View>
);

/** The 2 x 2 grid on the car details card: seats, gearbox, fuel, large bags. */
export const CarSpecGrid = ({ car }: { car: Pick<Car, 'seats' | 'transmission' | 'fuel' | 'largeBags'> }) => (
  <View testID="car-spec-grid" className="flex-row flex-wrap">
    <Spec icon="seat" text={formatSeats(car.seats)} />
    <Spec icon="gearbox" text={car.transmission} />
    <Spec icon="fuel" text={capitalize(car.fuel)} />
    <Spec icon="bag" text={formatBags(car.largeBags)} />
  </View>
);
