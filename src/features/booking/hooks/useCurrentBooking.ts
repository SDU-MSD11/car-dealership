import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '../store/useBookingStore';

/** The user's active booking, refreshed every time the screen gets focus. */
export const useCurrentBooking = () => {
  const signedIn = useAuthStore((s) => s.status === 'signedIn');
  const booking = useBookingStore((s) => s.current);
  const status = useBookingStore((s) => s.status);
  const message = useBookingStore((s) => s.error);

  const reload = useCallback(() => {
    if (useAuthStore.getState().status === 'signedIn') {
      useBookingStore.getState().loadCurrent().catch(() => undefined);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (signedIn) reload();
    }, [signedIn, reload]),
  );

  return {
    booking,
    /** True only while there is nothing to show yet. */
    loading: signedIn && !booking && (status === 'idle' || status === 'loading'),
    error: !booking && status === 'error' ? new Error(message ?? 'Something went wrong') : null,
    reload,
  };
};
