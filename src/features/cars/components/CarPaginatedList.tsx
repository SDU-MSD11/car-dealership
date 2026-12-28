import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import type { Car } from '@/utils/api';
import { useCarStore } from '../store/useCarStore';
import { CarCard } from './CarCard';
import { CarResultsGate } from './CarResultsGate';

interface CarPaginatedListProps {
  pageSize?: number;
}

export const CarPaginatedList = ({ pageSize = 5 }: CarPaginatedListProps) => {
  const cars = useCarStore((s) => s.cars);
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(cars.length / pageSize));
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const start = (safePage - 1) * pageSize;
  const pageCars = cars.slice(start, start + pageSize);
  const open = (car: Car) => router.push(`/home/car-details?id=${encodeURIComponent(car.id)}`);

  // New results (other filters) start at the first page again.
  useEffect(() => {
    setPage((p) => Math.min(p, totalPages));
  }, [totalPages]);

  return (
    <View testID="car-paginated-list" className="gap-3">
      <CarResultsGate>
        {pageCars.map((car) => (
          <CarCard key={car.id} car={car} onPress={open} />
        ))}
        {totalPages > 1 ? (
          <View className="gap-3">
            <View testID="page-buttons" className="flex-row flex-wrap items-center justify-center gap-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <Chip
                  key={n}
                  testID={`page-button-${n}`}
                  label={`Page ${n}`}
                  size="sm"
                  selected={n === safePage}
                  onPress={() => setPage(n)}
                />
              ))}
            </View>
            <View className="flex-row gap-3">
              <Button
                testID="prev-page"
                title="Prev"
                variant="outline"
                iconLeft="chevron-left"
                disabled={safePage <= 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
                className="flex-1"
              />
              <Button
                testID="next-page"
                title="Next"
                variant="outline"
                iconRight="chevron-right"
                disabled={safePage >= totalPages}
                onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex-1"
              />
            </View>
            <AppText testID="page-indicator" variant="small" tone="soft" className="text-center">
              Page {safePage} of {totalPages}
            </AppText>
          </View>
        ) : null}
      </CarResultsGate>
    </View>
  );
};
