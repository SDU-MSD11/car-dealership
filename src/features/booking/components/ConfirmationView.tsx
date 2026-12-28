import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { Button, Card, InfoList, StatusBanner } from '@/components/ui';
import { CarSummaryCard } from '@/features/cars';
import { formatKr, formatPickupSentence, formatShortDateTime } from '@/utils/format';
import { useBookingById } from '../hooks/useBookingById';
import { zoneRowTitle } from '../utils/status';
import { BookingGate } from './BookingGate';

/** "Car booked" result. */
export const ConfirmationView = ({ id, quoted }: { id?: string; /** The total the user saw when pressing "Book car". */ quoted?: string }) => {
  const { data: b, loading, error, reload } = useBookingById(id);
  const seen = quoted !== undefined && quoted !== '' && Number.isFinite(Number(quoted)) ? Number(quoted) : null;
  return (
    <BookingGate
      title="Car booked"
      next={`/booking/confirmation?id=${id ?? ''}`}
      loading={loading}
      error={error}
      empty={!b}
      onRetry={() => void reload()}
    >
      {b ? (
        <Screen
          title="Car booked"
          titleVariant="result"
          footer={
            <>
              <Button title="View receipt" variant="outline" onPress={() => router.push({ pathname: '/booking/receipt', params: { id: b.id } })} />
              <Button title="View booking" iconRight="chevron-right" onPress={() => router.replace('/current-booking')} />
            </>
          }
        >
          {seen !== null && seen !== b.total ? (
            <StatusBanner
              tone="warning"
              title="The price changed"
              message={`You saw ${formatKr(seen)} but the booking total is ${formatKr(b.total)}. Check the receipt, or contact Support if this looks wrong.`}
            />
          ) : null}
          <StatusBanner tone="success" title={formatPickupSentence(b.pickupAt)} message="Your receipt is ready in the app." />
          <Card padded={false} className="gap-1 p-3">
            <CarSummaryCard car={b.car} size="inset" subtitle={`Plate ${b.car.plate}`} />
            <View className="px-1">
              <InfoList
              rows={[
                { label: 'Pick-up', value: formatShortDateTime(b.pickupAt) },
                { label: 'Return', value: formatShortDateTime(b.returnAt) },
                { label: 'Place', value: zoneRowTitle(b.pickupZone, b.dropoffZone) },
                { label: 'Booking number', value: b.number },
                { label: 'Paid', value: formatKr(b.total) },
              ]}
            />
            </View>
          </Card>
        </Screen>
      ) : null}
    </BookingGate>
  );
};
