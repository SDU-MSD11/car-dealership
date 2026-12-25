import { useEffect } from 'react';
import type { Booking } from '@/utils/api';
import { useAuthStore } from '@/store/useAuthStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { useBookingStore } from '../store/useBookingStore';
import { isDueByToday } from '../utils/status';
import { useNow } from './useNow';

/** The active booking when it is due today or overdue and return reminders are on, otherwise null. Loads the booking once when signed in. */
export const useDueBooking = (): Booking | null => {
  const signedIn = useAuthStore((s) => s.status === 'signedIn');
  const current = useBookingStore((s) => s.current);
  const status = useBookingStore((s) => s.status);
  const reminders = usePreferencesStore((s) => s.settings.returnReminders);
  const now = useNow(60000);

  useEffect(() => {
    if (signedIn && status === 'idle') useBookingStore.getState().loadCurrent().catch(() => undefined);
  }, [signedIn, status]);

  if (!signedIn || !reminders || !current || current.status !== 'active') return null;
  return isDueByToday(current, now) ? current : null;
};
