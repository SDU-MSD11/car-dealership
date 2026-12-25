import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/layout';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { CarFilterForm, activeFilterCount, goBack, useCarStore } from '@/features/cars';

const FilterSortScreen = () => {
  const count = useCarStore((s) => s.cars.length);
  const status = useCarStore((s) => s.status);
  const filters = useCarStore((s) => s.filters);
  const sort = useCarStore((s) => s.sort);
  const load = useCarStore((s) => s.load);
  const resetFilters = useCarStore((s) => s.resetFilters);
  const hasChanges = activeFilterCount(filters) > 0 || sort !== 'distance';

  // Every change reloads the list so the result count stays true. The first run only loads when nothing was loaded yet (direct link).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (useCarStore.getState().status === 'idle') void load();
      return;
    }
    void load();
  }, [filters, sort, load]);

  const label =
    status === 'loading' || status === 'idle' ? 'Counting cars...' : count === 1 ? 'Show 1 car' : `Show ${count} cars`;

  return (
    <Screen
      title="Filters"
      right={
        <Button
          testID="reset-filters"
          title="Reset"
          variant="outline"
          disabled={!hasChanges}
          onPress={resetFilters}
          className="min-h-touch"
        />
      }
      footer={
        <>
          <AppText testID="filter-result-count" variant="small" tone="soft" accessibilityLiveRegion="polite">
            {status === 'error'
              ? 'Could not update the result count.'
              : count === 0 && status === 'ready'
                ? 'No cars match these filters.'
                : `${count} ${count === 1 ? 'car matches' : 'cars match'}`}
          </AppText>
          <View className="flex-row gap-3">
            <Button title="Back" variant="outline" iconLeft="chevron-left" onPress={goBack} className="min-w-[100px]" />
            <Button testID="show-results" title={label} onPress={goBack} className="flex-1" />
          </View>
        </>
      }
    >
      <CarFilterForm />
    </Screen>
  );
};

export default FilterSortScreen;
