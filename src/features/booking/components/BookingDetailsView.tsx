import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Screen } from '@/components/layout/Screen';
import {
  AppText,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LinkText,
  ListRow,
  LoadingState,
} from '@/components/ui';
import { CarSummaryCard } from '@/features/cars';
import { PaymentCardManager, isCardExpired, usePaymentCardStore } from '@/features/payments';
import { useAsync } from '@/hooks/useAsync';
import { useAuthStore } from '@/store/useAuthStore';
import { MAX_PICKUP_DAYS_AHEAD, api, isApiError } from '@/utils/api';
import type { PaymentCard, Quote, Zone } from '@/utils/api';
import { formatCardLabel, formatKr, formatShortDateTime } from '@/utils/format';
import { useBookingStore } from '../store/useBookingStore';
import { bookingErrorMessage, classifyBookingError } from '../utils/errors';
import { MAX_RENTAL_DAYS, defaultSchedule, pickupBounds, returnBounds, shiftReturn } from '../utils/schedule';
import { zoneRowTitle } from '../utils/status';
import { DateTimeSheet } from './DateTimeSheet';
import { PriceBox } from './PriceBox';
import { ZoneSheet } from './ZoneSheet';

type SheetName = 'pickup' | 'return' | 'zone' | 'card' | null;

export interface BookingDetailsViewProps {
  carId?: string;
  /** Opens a sheet on arrival ("card" when coming back from a declined payment). */
  sheet?: string;
}

interface Failure {
  kind: ReturnType<typeof classifyBookingError>;
  message: string;
}

const Form = ({ carId, sheet: sheetParam }: { carId: string; sheet?: string }) => {
  const draft = useBookingStore((s) => s.draft);
  const setDraft = useBookingStore((s) => s.setDraft);
  const create = useBookingStore((s) => s.create);
  const cardStore = usePaymentCardStore();
  const [sheet, setSheet] = useState<SheetName>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const lock = useRef(false);
  const consumedSheet = useRef(false);

  const car = useAsync(() => api.getCar(carId), [carId]);
  const zones = useAsync(() => api.listZones(), []);

  useEffect(() => {
    cardStore.load().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialise the draft for this car (keeps earlier choices when coming back for the same car).
  const carData = car.data;
  useEffect(() => {
    if (!carData) return;
    const current = useBookingStore.getState().draft;
    if (current.carId === carId && current.pickupAt && current.returnAt) {
      if (!current.dropoffZoneId) setDraft({ dropoffZoneId: carData.zone.id });
      return;
    }
    const schedule = defaultSchedule(new Date());
    setDraft({
      carId,
      pickupAt: schedule.pickup.toISOString(),
      returnAt: schedule.return.toISOString(),
      dropoffZoneId: carData.zone.id,
      cardId: null,
    });
  }, [carData, carId, setDraft]);

  // Pick a usable card when none (or a deleted / expired one) is chosen.
  const cards = cardStore.cards;
  const cardsReady = cardStore.status === 'ready';
  useEffect(() => {
    if (!cardsReady || draft.carId !== carId) return;
    const chosen = cards.find((c) => c.id === draft.cardId);
    if (chosen && !isCardExpired(chosen)) return;
    const usable = cards.filter((c) => !isCardExpired(c));
    const fallback = usable.find((c) => c.isDefault) ?? usable[0] ?? null;
    if ((fallback?.id ?? null) !== draft.cardId) setDraft({ cardId: fallback?.id ?? null });
  }, [cards, cardsReady, draft.carId, draft.cardId, carId, setDraft]);

  const ready = !!carData && draft.carId === carId && !!draft.pickupAt && !!draft.returnAt;

  // Open the requested sheet once (e.g. "Change card" after a decline).
  // The flag is re-armed as soon as the param is gone, so a second decline opens the sheet again.
  useEffect(() => {
    if (sheetParam !== 'card') {
      consumedSheet.current = false;
      return;
    }
    if (ready && !consumedSheet.current) {
      consumedSheet.current = true;
      setSheet('card');
      router.setParams({ sheet: undefined });
    }
  }, [ready, sheetParam]);

  // The quote remembers which car and dates it was made for: useAsync keeps old data while it reloads.
  const quoteKey = ready ? `${carId}|${draft.pickupAt}|${draft.returnAt}` : null;
  const quote = useAsync<{ key: string; quote: Quote } | null>(async () => {
    if (!quoteKey) return null;
    const result = await api.quoteBooking({ carId, pickupAt: draft.pickupAt as string, returnAt: draft.returnAt as string });
    return { key: quoteKey, quote: result };
  }, [quoteKey]);

  if (car.loading && !carData) {
    return (
      <Screen title="Booking details" step={{ current: 3 }}>
        <LoadingState label="Loading your booking" />
      </Screen>
    );
  }
  if (car.error || !carData) {
    const missing = isApiError(car.error) && car.error.code === 'NOT_FOUND';
    return (
      <Screen title="Booking details" step={{ current: 3 }}>
        {missing ? (
          <EmptyState title="Car not found" message="This car is no longer available." action={{ label: 'Choose another car', onPress: () => router.dismissTo('/') }} />
        ) : (
          <ErrorState title="Could not load the car" onRetry={() => void car.reload()} />
        )}
      </Screen>
    );
  }
  if (!ready) {
    return (
      <Screen title="Booking details" step={{ current: 3 }}>
        <LoadingState label="Preparing your booking" />
      </Screen>
    );
  }

  const pickup = new Date(draft.pickupAt as string);
  const ret = new Date(draft.returnAt as string);
  const pickupZone = carData.zone;
  const dropoff: Zone = zones.data?.find((z) => z.id === draft.dropoffZoneId) ?? pickupZone;
  const card = cards.find((c) => c.id === draft.cardId) ?? null;

  // Only a finished quote for exactly this car and these dates counts as the price the user sees.
  const validQuote = !quote.loading && !quote.error && quote.data?.key === quoteKey ? quote.data.quote : null;
  const quoteGone = isApiError(quote.error) && quote.error.code === 'CAR_UNAVAILABLE';
  const quoteError = quote.error
    ? quoteGone
      ? 'No price: this car cannot be booked.'
      : isApiError(quote.error) && quote.error.code === 'VALIDATION_ERROR'
        ? quote.error.message
        : 'Could not calculate the price. Check your connection.'
    : null;

  const chooseCard = (c: PaymentCard) => {
    setDraft({ cardId: c.id });
    setSheet(null);
  };

  const book = async () => {
    if (lock.current) return;
    const seen = validQuote?.total;
    if (seen === undefined) return;
    if (!card) {
      setSheet('card');
      return;
    }
    lock.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      const booking = await create();
      router.dismissTo('/');
      router.navigate({
        pathname: '/booking/confirmation',
        params: booking.total !== seen ? { id: booking.id, quoted: String(seen) } : { id: booking.id },
      });
    } catch (e) {
      const kind = classifyBookingError(e);
      if (kind === 'declined') {
        router.push({ pathname: '/home/booking-failed', params: { carId } });
      } else {
        setFailure({ kind, message: bookingErrorMessage(e) });
      }
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Screen
      title="Booking details"
      step={{ current: 3 }}
      footer={
        <View className="flex-row gap-3">
          <Button title="Back" variant="outline" iconLeft="chevron-left" onPress={() => router.back()} className="min-w-[100px]" />
          <Button title="Book car" onPress={book} loading={submitting} disabled={!validQuote || quoteGone} className="flex-1" />
        </View>
      }
    >
      <CarSummaryCard car={carData} subtitle={`${formatKr(carData.pricePerDay)} per day`} />

      <Card variant="raised" padded={false}>
        <ListRow icon="calendar" label="Pick-up" title={formatShortDateTime(pickup)} actionLabel="Change" onActionPress={() => setSheet('pickup')} />
        <ListRow icon="clock" label="Return" title={formatShortDateTime(ret)} actionLabel="Change" onActionPress={() => setSheet('return')} />
        <ListRow
          icon="pin"
          label="Pick-up and drop-off"
          title={zoneRowTitle(pickupZone, dropoff)}
          actionLabel="Change"
          onActionPress={() => setSheet('zone')}
        />
        <ListRow
          icon="card"
          label="Pay with"
          title={card ? formatCardLabel(card.brand, card.last4) : 'No card saved'}
          actionLabel={card ? 'Change' : 'Add card'}
          onActionPress={() => setSheet('card')}
          divider={false}
        />
      </Card>

      <PriceBox
        quote={validQuote}
        loading={quote.loading}
        error={quoteError}
        onRetry={quoteGone ? undefined : () => void quote.reload()}
      />

      {quoteGone ? (
        <View accessibilityRole="alert" className="gap-1 rounded-card border-2 border-negative bg-negative-soft p-4">
          <AppText>This car is no longer available.</AppText>
          <LinkText onPress={() => router.dismissTo('/')}>Choose another car</LinkText>
        </View>
      ) : null}

      {failure ? (
        <View accessibilityRole="alert" className="gap-1 rounded-card border-2 border-negative bg-negative-soft p-4">
          <AppText>{failure.message}</AppText>
          {failure.kind === 'unavailable' ? <LinkText onPress={() => router.dismissTo('/')}>Choose another car</LinkText> : null}
          {failure.kind === 'active' ? <LinkText onPress={() => router.navigate('/current-booking')}>View your booking</LinkText> : null}
          {failure.kind === 'unknown' ? <LinkText onPress={() => router.navigate('/current-booking')}>Check Booking</LinkText> : null}
        </View>
      ) : null}

      <DateTimeSheet
        visible={sheet === 'pickup'}
        title="Pick-up"
        value={pickup}
        range={pickupBounds(new Date())}
        hint={`You can book up to ${MAX_PICKUP_DAYS_AHEAD} days ahead.`}
        onClose={() => setSheet(null)}
        onConfirm={(d) => {
          setDraft({ pickupAt: d.toISOString(), returnAt: shiftReturn(pickup, ret, d).toISOString() });
          setSheet(null);
        }}
      />
      <DateTimeSheet
        visible={sheet === 'return'}
        title="Return"
        value={ret}
        range={returnBounds(pickup)}
        hint={`Rentals last at most ${MAX_RENTAL_DAYS} days.`}
        onClose={() => setSheet(null)}
        onConfirm={(d) => {
          setDraft({ returnAt: d.toISOString() });
          setSheet(null);
        }}
      />
      <ZoneSheet
        visible={sheet === 'zone'}
        zones={zones.data ?? [pickupZone]}
        selectedId={dropoff.id}
        pickupZoneId={pickupZone.id}
        onClose={() => setSheet(null)}
        onSelect={(z) => {
          setDraft({ dropoffZoneId: z.id });
          setSheet(null);
        }}
      />
      <BottomSheet visible={sheet === 'card'} onClose={() => setSheet(null)} title="Pay with">
        <PaymentCardManager selectedId={draft.cardId ?? undefined} onSelect={chooseCard} startAdding={cardsReady && cards.length === 0} />
      </BottomSheet>
    </Screen>
  );
};

/** Step 3 of 3. Needs a signed in user (sends signed out users to login and back). */
export const BookingDetailsView = ({ carId, sheet }: BookingDetailsViewProps) => {
  const status = useAuthStore((s) => s.status);

  if (!carId) {
    return (
      <Screen title="Booking details">
        <EmptyState title="No car chosen" message="Pick a car first to see its booking details." action={{ label: 'Choose a car', onPress: () => router.dismissTo('/') }} />
      </Screen>
    );
  }
  if (status === 'loading') {
    return (
      <Screen title="Booking details" step={{ current: 3 }}>
        <LoadingState />
      </Screen>
    );
  }
  if (status === 'signedOut') {
    return (
      <Redirect
        href={{
          pathname: '/home/login-register',
          params: { carId, next: `/home/booking-details?carId=${carId}` },
        }}
      />
    );
  }
  return <Form carId={carId} sheet={sheet} />;
};
