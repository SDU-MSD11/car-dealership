import { View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/ui/Button';
import type { Car } from '@/utils/api';
import { useCarStore } from '../store/useCarStore';
import { CarCard } from './CarCard';
import { CarResultsGate } from './CarResultsGate';

export const PREVIEW_COUNT = 3;

export interface CarPreviewListProps {
  /** Whether the car buttons are dark. False when another action on the screen is primary (due booking banner). */
  primary?: boolean;
}

/** First three results (the selected car first), then a button to the full list. */
export const CarPreviewList = ({ primary = true }: CarPreviewListProps) => {
  const cars = useCarStore((s) => s.cars);
  const selectedCarId = useCarStore((s) => s.selectedCarId);

  const ordered = selectedCarId
    ? [...cars].sort((a, b) => Number(b.id === selectedCarId) - Number(a.id === selectedCarId))
    : cars;
  const open = (car: Car) => router.push(`/home/car-details?id=${encodeURIComponent(car.id)}`);

  return (
    <View testID="car-preview-list" className="gap-3">
      <CarResultsGate>
        {ordered.slice(0, PREVIEW_COUNT).map((car) => (
          <CarCard key={car.id} car={car} primary={primary} onPress={open} />
        ))}
        {cars.length > PREVIEW_COUNT ? (
          <Button
            testID="view-more-results"
            title="View more results"
            variant="outline"
            iconRight="chevron-right"
            onPress={() => router.push('/home/full-car-list')}
          />
        ) : null}
      </CarResultsGate>
    </View>
  );
};
