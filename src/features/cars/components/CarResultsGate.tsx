import type { ReactNode } from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { activeFilterCount, useCarStore } from '../store/useCarStore';

/** Shows loading / error with retry / empty states, or the children once there are cars to show. */
export const CarResultsGate = ({ children }: { children: ReactNode }) => {
  const cars = useCarStore((s) => s.cars);
  const status = useCarStore((s) => s.status);
  const query = useCarStore((s) => s.query);
  const filters = useCarStore((s) => s.filters);
  const load = useCarStore((s) => s.load);
  const resetFilters = useCarStore((s) => s.resetFilters);
  const setQuery = useCarStore((s) => s.setQuery);

  if (cars.length > 0) return <>{children}</>;
  if (status === 'idle' || status === 'loading') return <LoadingState label="Finding cars near you" />;
  if (status === 'error') {
    return <ErrorState title="Could not load cars" message="Check your connection and try again." onRetry={() => void load()} />;
  }
  const narrowed = activeFilterCount(filters) > 0 || query.trim().length > 0;
  return (
    <EmptyState
      title="No cars found"
      message={narrowed ? 'Try a different search or clear your filters.' : 'There are no cars available right now.'}
      action={
        narrowed
          ? {
              label: 'Clear search and filters',
              onPress: () => {
                setQuery('');
                resetFilters();
                void useCarStore.getState().load();
              },
            }
          : undefined
      }
    />
  );
};
