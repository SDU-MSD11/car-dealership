import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, Card, InfoList } from '@/components/ui';
import { CarSummaryCard } from '@/features/cars';
import {
  formatCardLabel,
  formatDays,
  formatKr,
  formatKrDecimals,
  formatLongDate,
  formatRentalRange,
  formatShortDateTime,
} from '@/utils/format';
import { useBookingById } from '../hooks/useBookingById';
import { saveReceipt } from '../utils/receipt';
import { BookingGate } from './BookingGate';

/** Receipt with a working "Download receipt" (file download on web, share sheet on phones). */
export const ReceiptView = ({ id }: { id?: string }) => {
  const { data: b, loading, error, reload } = useBookingById(id);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const lock = useRef(false);

  const download = async () => {
    if (!b || lock.current) return;
    lock.current = true;
    setBusy(true);
    setNote(null);
    try {
      const result = await saveReceipt(b);
      if (result === 'downloaded') setNote({ text: 'Receipt downloaded.', ok: true });
      else if (result === 'shared') setNote({ text: 'Receipt shared.', ok: true });
    } catch {
      setNote({ text: 'Could not save the receipt. Try again.', ok: false });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/current-booking'));

  return (
    <BookingGate
      title="Receipt"
      next={`/booking/receipt?id=${id ?? ''}`}
      loading={loading}
      error={error}
      empty={!b}
      emptyTitle="No receipt"
      emptyMessage="Receipts show up here once you have booked a car."
      onRetry={() => void reload()}
    >
      {b ? (
        <Screen
          title="Receipt"
          titleVariant="result"
          footer={
            <View className="flex-row gap-3">
              <Button title="Back" variant="outline" iconLeft="chevron-left" onPress={goBack} className="min-w-[100px]" />
              <Button title="Download receipt" onPress={download} loading={busy} className="flex-1" />
            </View>
          }
        >
          <CarSummaryCard car={b.car} subtitle={`Plate ${b.car.plate}`} />
          <Card padded={false} className="px-4 py-2">
            <InfoList
              rows={[
                { label: 'Booking number', value: b.number },
                { label: 'Paid on', value: formatLongDate(b.paidAt) },
                { label: 'Rental', value: formatRentalRange(b.pickupAt, b.returnAt) },
                ...(b.returnedAt ? [{ label: 'Returned', value: formatShortDateTime(b.returnedAt) }] : []),
                { label: `${formatDays(b.days)} at ${formatKr(b.pricePerDay)}`, value: formatKr(b.subtotal) },
                ...(b.discount > 0 ? [{ label: 'Reward discount', value: `-${formatKr(b.discount)}` }] : []),
                { label: 'Paid with', value: formatCardLabel(b.card.brand, b.card.last4) },
              ]}
            />
          </Card>
          <View className="mt-1 border-y-2 border-line px-4 py-4">
            <View className="flex-row items-center justify-between">
              <AppText variant="heading">Total paid</AppText>
              <AppText variant="heading" testID="receipt-total">
                {formatKrDecimals(b.total)}
              </AppText>
            </View>
            <View className="mt-1 flex-row items-center justify-between">
              <AppText tone="soft">VAT included (25%)</AppText>
              <AppText>{formatKrDecimals(b.vatIncluded)}</AppText>
            </View>
            {b.extraToPay > 0 ? (
              <View className="mt-3 flex-row items-center justify-between">
                <AppText>Late return, still to pay</AppText>
                <AppText testID="receipt-extra">{formatKrDecimals(b.extraToPay)}</AppText>
              </View>
            ) : null}
          </View>
          {note ? (
            <AppText tone={note.ok ? 'positive' : 'negative'} accessibilityRole="alert">
              {note.text}
            </AppText>
          ) : null}
          <AppText variant="small" tone="soft">
            Payments are simulated in this demo.
          </AppText>
        </Screen>
      ) : null}
    </BookingGate>
  );
};
