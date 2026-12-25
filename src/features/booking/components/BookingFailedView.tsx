import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, Card, StatusBanner } from '@/components/ui';
import { CarSummaryCard } from '@/features/cars';
import { useAsync } from '@/hooks/useAsync';
import { api } from '@/utils/api';
import { formatKr } from '@/utils/format';

const STEPS = [
  'Check the card number and expiry date.',
  'Or pay with another card.',
  'If it fails again, call your bank or open Support.',
];

/** Shown after a CARD_DECLINED answer. Your choices stay saved, so "Change card" lands back on the booking with the card list open. */
export const BookingFailedView = ({ carId }: { carId?: string }) => {
  const car = useAsync(() => (carId ? api.getCar(carId) : Promise.resolve(null)), [carId]);

  const changeCard = () => {
    if (carId) router.dismissTo({ pathname: '/home/booking-details', params: { carId, sheet: 'card' } });
    else router.dismissTo('/');
  };

  return (
    <Screen
      title="Car not booked"
      titleVariant="result"
      footer={
        <View className="gap-3">
          <Button title="Change card" onPress={changeCard} />
          <Button title="Choose another car" variant="outline" onPress={() => router.dismissTo('/')} />
        </View>
      }
    >
      <StatusBanner tone="danger" title="Your card was declined" message="You have not been charged." />
      <Card padded={false} className="gap-3 p-3">
        {car.data ? (
          <CarSummaryCard car={car.data} size="sm" subtitle={`${formatKr(car.data.pricePerDay)} per day`} />
        ) : null}
        <AppText variant="subheading" className="px-1 pt-1">
          What to do next
        </AppText>
        <View className="gap-2 pl-[11px] pr-1">
          {STEPS.map((step, i) => (
            <View key={step} className="flex-row gap-0.5">
              <AppText className="min-w-[12px]">{`${i + 1}.`}</AppText>
              <AppText className="flex-1">{step}</AppText>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
};
