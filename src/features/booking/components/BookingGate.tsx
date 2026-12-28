import type { ReactNode } from 'react';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { loginHref } from '@/features/auth';
import { Screen } from '@/components/layout/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui';
import { useAuthStore } from '@/store/useAuthStore';
import { isApiError } from '@/utils/api';

export interface BookingGateProps {
  title: string;
  /** Where "Sign in" brings the user back to. */
  next: string;
  loading?: boolean;
  error?: Error | null;
  /** True when the data is loaded and there is nothing to show. */
  empty?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  onRetry?: () => void;
  children: ReactNode;
}

/** Shared states of the booking screens: signed out, loading, error with retry, nothing there. Renders `children` when all is well. */
export const BookingGate = ({
  title,
  next,
  loading,
  error,
  empty,
  emptyTitle = 'No active booking',
  emptyMessage = 'Book a car and it will show up here.',
  onRetry,
  children,
}: BookingGateProps) => {
  const status = useAuthStore((s) => s.status);

  if (status === 'signedOut') {
    return (
      <Screen title={title}>
        <EmptyState
          icon="person"
          title="Sign in to see your booking"
          message="Your bookings are saved to your account."
          action={{ label: 'Sign in', onPress: () => router.push(loginHref('booking', { next }) as Href) }}
        />
      </Screen>
    );
  }
  if (status === 'loading' || loading) {
    return (
      <Screen title={title}>
        <LoadingState label="Loading your booking" />
      </Screen>
    );
  }
  if (error) {
    const missing = isApiError(error) && error.code === 'NOT_FOUND';
    return (
      <Screen title={title}>
        {missing ? (
          <EmptyState
            icon="key"
            title="Booking not found"
            message="This booking does not exist or belongs to another account."
            action={{ label: 'Go to my booking', onPress: () => router.navigate('/current-booking') }}
          />
        ) : (
          <ErrorState title="Could not load your booking" onRetry={onRetry} />
        )}
      </Screen>
    );
  }
  if (empty) {
    return (
      <Screen title={title}>
        <EmptyState
          icon="key"
          title={emptyTitle}
          message={emptyMessage}
          action={{ label: 'Find a car', onPress: () => router.navigate('/') }}
        />
      </Screen>
    );
  }
  return <>{children}</>;
};
