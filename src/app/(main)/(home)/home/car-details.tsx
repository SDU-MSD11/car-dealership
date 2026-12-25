import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { Screen } from '@/components/layout';
import { loginHref } from '@/features/auth';
import { useBookingStore } from '@/features/booking';
import { CarIllustration, CarSpecGrid, IncludedList, goBack, useCarStore } from '@/features/cars';
import { useAsync } from '@/hooks/useAsync';
import { useAuthStore } from '@/store/useAuthStore';
import { api, isApiError } from '@/utils/api';
import type { Car } from '@/utils/api';
import { formatKr, formatWalkAway } from '@/utils/format';

interface Loaded {
  car: Car;
  /** The car is in someone's active booking (it is missing from the public list). */
  booked: boolean;
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

const CarDetailsScreen = () => {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = first(params.id);
  const coords = useCarStore((s) => s.coords);
  const signedIn = useAuthStore((s) => s.status === 'signedIn');
  const currentCarId = useBookingStore((s) => s.current?.car.id ?? null);
  const startDraft = useBookingStore((s) => s.startDraft);

  const { data, loading, error, reload } = useAsync<Loaded | null>(async () => {
    if (!id) return null;
    const where = coords ? { lat: coords.lat, lng: coords.lng } : undefined;
    const car = await api.getCar(id, where);
    // The public list leaves out booked cars, so a missing car means it is taken.
    const available = await api
      .listCars(where)
      .then((cars) => cars.some((c) => c.id === car.id))
      .catch(() => true);
    return { car, booked: !available };
  }, [id, coords?.lat, coords?.lng]);

  const notFound = !id || (error && isApiError(error) && error.code === 'NOT_FOUND');
  const title = 'Car details';

  if (notFound) {
    return (
      <Screen title={title} scroll={false}>
        <EmptyState
          title="Car not found"
          message="This car does not exist or is no longer listed."
          icon="warning"
          action={{ label: 'Back to cars', onPress: goBack }}
        />
      </Screen>
    );
  }

  if (error && !data) {
    return (
      <Screen title={title} scroll={false}>
        <ErrorState title="Could not load this car" message="Check your connection and try again." onRetry={() => void reload()} />
        <Button title="Back" variant="outline" iconLeft="chevron-left" onPress={goBack} className="mt-2" />
      </Screen>
    );
  }

  if (loading && !data) {
    return (
      <Screen title={title} step={{ current: 1 }} scroll={false}>
        <LoadingState label="Loading car" />
      </Screen>
    );
  }

  if (!data) return null;
  const { car } = data;
  const unavailable = data.booked || currentCarId === car.id;

  const choose = () => {
    startDraft(car.id);
    const target = `/home/booking-details?carId=${encodeURIComponent(car.id)}`;
    if (signedIn) router.push(target);
    else router.push(loginHref('home', { carId: car.id, next: target }) as Href);
  };

  return (
    <Screen
      title={title}
      step={{ current: 1 }}
      footer={
        <>
          <View className="flex-row items-baseline justify-between gap-3">
            <AppText variant="bodyStrong" className="shrink-0">
              {formatKr(car.pricePerDay)} <AppText>per day</AppText>
            </AppText>
            <AppText variant="small" tone="soft" className="shrink">
              {formatWalkAway(car.walkMinutes, car.distanceMeters)}
            </AppText>
          </View>
          <View className="flex-row gap-3">
            <Button title="Back" variant="outline" iconLeft="chevron-left" onPress={goBack} className="min-w-[100px]" />
            <Button title="Choose this car" onPress={choose} disabled={unavailable} className="flex-1" />
          </View>
        </>
      }
    >
      {unavailable ? (
        <StatusBanner
          tone="warning"
          title="This car is already booked"
          message="Go back and pick another car, or check again later."
        />
      ) : null}
      <Card variant="tint" padded={false} className="items-center justify-center px-4 py-6">
        <View className="w-[275px] max-w-full">
          <CarIllustration variant={car.illustration} accessibilityLabel={`${car.maker} ${car.model}`} />
        </View>
      </Card>
      <Card padded={false} className="gap-1.5 px-4 pb-2 pt-[10px]">
        <AppText variant="subheading" accessibilityRole="header">
          {car.maker} {car.model}
        </AppText>
        <CarSpecGrid car={car} />
      </Card>
      <IncludedList />
    </Screen>
  );
};

export default CarDetailsScreen;
