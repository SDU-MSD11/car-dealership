import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, Card, Icon, LinkText } from '@/components/ui';
import { CarSummaryCard } from '@/features/cars';
import { BookingOutcomeUnknownError } from '../utils/errors';
import { formatDuration, formatKr } from '@/utils/format';
import { useCurrentBooking } from '../hooks/useCurrentBooking';
import { useNow } from '../hooks/useNow';
import { useBookingStore } from '../store/useBookingStore';
import { formatReturnBy } from '../utils/status';
import { BookingGate } from './BookingGate';

/** "Return car": confirm the drop-off zone and return time, then end the rental. */
export const ReturnSystemView = () => {
  const { booking: b, loading, error, reload } = useCurrentBooking();
  const now = useNow(30000);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [unknown, setUnknown] = useState(false);
  const lock = useRef(false);

  const doReturn = async () => {
    if (!b || lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailure(null);
    setUnknown(false);
    try {
      const returned = await useBookingStore.getState().returnBooking(b.id);
      router.replace({ pathname: '/booking/return-confirmed', params: { id: returned.id } });
    } catch (e) {
      setUnknown(e instanceof BookingOutcomeUnknownError);
      setFailure(e instanceof BookingOutcomeUnknownError ? e.message : 'Could not return the car. Try again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <BookingGate title="Return car" next="/booking/return-system" loading={loading} error={error} empty={!b} onRetry={reload}>
      {b ? (
        (() => {
          const msLeft = new Date(b.returnAt).getTime() - now.getTime();
          const leftText =
            msLeft >= 0
              ? `You have ${formatDuration(Math.round(msLeft / 60000))} left.`
              : `You are ${formatDuration(Math.round(-msLeft / 60000))} late. Each started extra day costs ${formatKr(b.pricePerDay)}.`;
          return (
            <Screen
              title="Return car"
              titleVariant="result"
              footer={
                <>
                  {failure ? (
                    <AppText tone="negative" className="text-center" accessibilityRole="alert">
                      {failure}
                    </AppText>
                  ) : (
                    <AppText className="text-center">This locks the car and ends your rental.</AppText>
                  )}
                  {failure && unknown ? (
                    <View className="items-center">
                      <LinkText onPress={() => router.navigate('/current-booking')}>Check Booking</LinkText>
                    </View>
                  ) : null}
                  <View className="flex-row gap-3">
                    <Button title="Back" variant="outline" iconLeft="chevron-left" onPress={() => router.back()} className="min-w-[100px]" />
                    <Button title="Return car" onPress={doReturn} loading={busy} className="flex-1" />
                  </View>
                </>
              }
            >
              <CarSummaryCard car={b.car} layout="stacked" size="lg" subtitle={`Plate ${b.car.plate}`} />
              <Card className="gap-3">
                <View className="flex-row gap-3">
                  <Icon name="pin" size={20} scale={1.1} />
                  <View className="flex-1">
                    <AppText tone="soft">Drop-off zone</AppText>
                    <AppText variant="bodyStrong">{`${b.dropoffZone.name}, ${b.dropoffZone.place}`}</AppText>
                    <AppText>Park in any free space in the zone.</AppText>
                  </View>
                </View>
                <View className="border-t border-line" />
                <View className="flex-row gap-3">
                  <Icon name="clock" size={20} scale={1.1} />
                  <View className="flex-1">
                    <AppText tone="soft">Return time</AppText>
                    <AppText variant="bodyStrong">{formatReturnBy(b.returnAt, now)}</AppText>
                    <AppText tone={msLeft < 0 ? 'negative' : 'ink'}>{leftText}</AppText>
                  </View>
                </View>
              </Card>
            </Screen>
          );
        })()
      ) : null}
    </BookingGate>
  );
};
