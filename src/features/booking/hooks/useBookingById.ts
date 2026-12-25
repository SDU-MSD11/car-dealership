import { useAsync } from '@/hooks/useAsync';
import { api } from '@/utils/api';
import type { Booking } from '@/utils/api';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '../store/useBookingStore';

/** A booking by id. Uses the one already in the store (just booked / just returned) and only asks the API otherwise. */
export const useBookingById = (id?: string) => {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const loader = async (): Promise<Booking | null> => {
    if (!id) return null;
    const { current, lastReturned } = useBookingStore.getState();
    if (current?.id === id) return current;
    if (lastReturned?.id === id) return lastReturned;
    return api.getBooking(id);
  };
  return useAsync(loader, [id, userId]);
};
