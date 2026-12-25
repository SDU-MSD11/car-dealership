import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, Card, Icon } from '@/components/ui';
import { CarSummaryCard } from '@/features/cars';
import { formatDayTime, formatDuration, formatKr, formatShortDateTime, formatTimeLeft } from '@/utils/format';
import { useCurrentBooking } from '../hooks/useCurrentBooking';
import { useNow } from '../hooks/useNow';
import { openDirections } from '../utils/directions';
import { bookingPhase, bookingProgress, returnChecklist } from '../utils/status';
import { BookingGate } from './BookingGate';
import { ZoneMapStrip } from './ZoneMapStrip';

/** Current booking: progress, time left, drop-off zone, checklist and "Start return". */
export const CurrentBookingView = () => {
  const { booking: b, loading, error, reload } = useCurrentBooking();
  const now = useNow(30000);
  const [mapError, setMapError] = useState(false);

  return (
    <BookingGate title="Current booking" next="/current-booking" loading={loading} error={error} empty={!b} onRetry={reload}>
      {b ? (
        (() => {
          const phase = bookingPhase(b, now);
          const progress = bookingProgress(b, now);
          const timeText =
            phase === 'upcoming'
              ? `Starts in ${formatDuration(Math.max(1, Math.round((new Date(b.pickupAt).getTime() - now.getTime()) / 60000)))}`
              : formatTimeLeft(b.returnAt, now);
          const late = phase === 'overdue';
          return (
            <Screen
              title="Current booking"
              onRefresh={reload}
              footer={<Button title="Start return" iconRight="chevron-right" onPress={() => router.push('/booking/return-system')} />}
            >
              <CarSummaryCard car={b.car} subtitle={`Plate ${b.car.plate}`} size="lg" />

              <View className="gap-1.5">
                <View className="flex-row justify-between gap-3">
                  <View>
                    <AppText tone="soft">{phase === 'upcoming' ? 'Pick-up' : 'Picked up'}</AppText>
                    <AppText variant="bodyStrong">{formatShortDateTime(b.pickupAt)}</AppText>
                  </View>
                  <View className="items-end">
                    <AppText tone="soft">Return by</AppText>
                    <AppText variant="bodyStrong">{formatDayTime(b.returnAt, now)}</AppText>
                  </View>
                </View>
                <View
                  accessible
                  accessibilityLabel="Rental progress"
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
                  className="h-2 overflow-hidden rounded-full bg-line"
                >
                  <View className={`h-2 rounded-full ${late ? 'bg-negative' : 'bg-accent'}`} style={{ width: `${Math.round(progress * 100)}%` }} />
                </View>
                <AppText variant="bodyStrong" tone={late ? 'negative' : 'ink'} testID="time-left">
                  {timeText}
                </AppText>
                {late ? (
                  <AppText variant="small" tone="soft">
                    {`Return the car soon. Each started extra day costs ${formatKr(b.pricePerDay)}.`}
                  </AppText>
                ) : null}
                {phase === 'upcoming' ? (
                  <AppText variant="small" tone="soft">
                    You can end this booking early with Start return.
                  </AppText>
                ) : null}
              </View>

              <ZoneMapStrip
                zoneName={b.dropoffZone.name}
                place={b.dropoffZone.place}
                onDirections={async () => setMapError(!(await openDirections(b.dropoffZone.latitude, b.dropoffZone.longitude)))}
              />
              {mapError ? (
                <AppText variant="small" tone="negative" accessibilityRole="alert">
                  Could not open the maps app.
                </AppText>
              ) : null}

              <AppText variant="subheading" accessibilityRole="header">
                Before you return
              </AppText>
              <Card padded={false} className="gap-2 px-4 py-3">
                {returnChecklist(b.car.fuel, b.dropoffZone.name).map((item) => (
                  <View key={item.text} className="min-h-[24px] flex-row items-center gap-2">
                    <Icon name={item.icon} size={20} />
                    <AppText className="flex-1">{item.text}</AppText>
                  </View>
                ))}
              </Card>
            </Screen>
          );
        })()
      ) : null}
    </BookingGate>
  );
};
