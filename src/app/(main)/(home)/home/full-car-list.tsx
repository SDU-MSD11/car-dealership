import { useCallback } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/layout';
import { CarPaginatedList, activeFilterCount, goBack, useCarStore } from '@/features/cars';

const FullCarListScreen = () => {
  const count = useCarStore((s) => s.cars.length);
  const status = useCarStore((s) => s.status);
  const filters = useCarStore((s) => s.filters);
  const load = useCarStore((s) => s.load);
  const filterCount = activeFilterCount(filters);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen
      title="All cars"
      right={
        <Button
          testID="list-filters-button"
          title={filterCount > 0 ? `Filters (${filterCount})` : 'Filters'}
          variant="outline"
          iconLeft="sliders"
          onPress={() => router.push('/home/filter-sort')}
          className="min-h-touch"
        />
      }
      footer={<Button title="Back" variant="outline" iconLeft="chevron-left" onPress={goBack} />}
    >
      {status === 'ready' || count > 0 ? (
        <AppText testID="result-count" tone="soft">
          {count === 1 ? '1 car available' : `${count} cars available`}
        </AppText>
      ) : null}
      <CarPaginatedList pageSize={5} />
    </Screen>
  );
};

export default FullCarListScreen;
