import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, Card, InfoList, StatusBanner } from '@/components/ui';
import { CarSummaryCard } from '@/features/cars';
import { formatKr, formatShortDateTime } from '@/utils/format';
import { useBookingById } from '../hooks/useBookingById';
import { pointsEarned } from '../utils/status';
import { BookingGate } from './BookingGate';

/** "Car returned" result: extra to pay, total paid, points earned. */
export const ReturnConfirmedView = ({ id }: { id?: string }) => {
  const { data: b, loading, error, reload } = useBookingById(id);

  const backHome = () => {
    // Reset the booking tab so the back gesture can not return to the finished rental.
    router.dismissTo('/current-booking');
    router.navigate('/');
  };

  return (
    <BookingGate
      title="Car returned"
      next={`/booking/return-confirmed?id=${id ?? ''}`}
      loading={loading}
      error={error}
      empty={!b}
      emptyTitle="Nothing returned yet"
      emptyMessage="Your returned rental shows up here."
      onRetry={() => void reload()}
    >
      {b ? (
        <Screen title="Car returned" titleVariant="result" footer={<Button title="Back to Home" iconRight="home" onPress={backHome} />}>
          <StatusBanner tone="success" title="Your rental has ended" message="The car is locked. Your receipt is ready in the app." />
          <Card padded={false} className="gap-1 p-3">
            <CarSummaryCard car={b.car} size="inset" subtitle={`Plate ${b.car.plate}`} />
            <View className="px-1">
              <InfoList
              rows={[
                { label: 'Returned', value: formatShortDateTime(b.returnedAt ?? b.returnAt) },
                { label: 'Drop-off', value: `${b.dropoffZone.name}, ${b.dropoffZone.place}` },
                { label: 'Booking number', value: b.number },
                // b.total was paid when booking. A late fee is owed on top and not charged yet, so it comes after the total.
                ...(b.extraToPay > 0 ? [] : [{ label: 'Extra to pay', value: formatKr(b.extraToPay) }]),
                { label: 'Total paid', value: formatKr(b.total) },
                ...(b.extraToPay > 0 ? [{ label: 'Late fee, still to pay', value: formatKr(b.extraToPay) }] : []),
                { label: 'Points earned', value: `+${pointsEarned(b)}` },
              ]}
            />
            </View>
          </Card>
          {b.extraToPay > 0 ? (
            <AppText variant="small" tone="soft">
              The car came back after the agreed time, so each started extra day is owed at the daily price. It was not part of the total paid and has not been charged yet.
            </AppText>
          ) : null}
        </Screen>
      ) : null}
    </BookingGate>
  );
};
