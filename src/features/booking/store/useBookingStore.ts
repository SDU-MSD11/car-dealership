import { create } from 'zustand';
import { api, isApiError } from '@/utils/api';
import type { Booking } from '@/utils/api';
import { useAuthStore } from '@/store/useAuthStore';
import { BookingOutcomeUnknownError } from '../utils/errors';

export interface BookingDraft {
  carId: string | null;
  /** ISO strings */
  pickupAt: string | null;
  returnAt: string | null;
  dropoffZoneId: string | null;
  cardId: string | null;
}

export const EMPTY_DRAFT: BookingDraft = {
  carId: null,
  pickupAt: null,
  returnAt: null,
  dropoffZoneId: null,
  cardId: null,
};

/** A draft whose pickup is further in the past than this loses its dates (the API rejects pickups before now - 1h). */
const STALE_PICKUP_MS = 60 * 60 * 1000;

export type BookingLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface BookingState {
  /** The user's active booking, null when none. */
  current: Booking | null;
  /** The booking returned most recently in this session (for the result screens). */
  lastReturned: Booking | null;
  status: BookingLoadStatus;
  error: string | null;
  draft: BookingDraft;
  loadCurrent: () => Promise<Booking | null>;
  /** Creates a booking from the draft. Rejects with ApiError (CARD_DECLINED, CAR_UNAVAILABLE, ...). */
  create: () => Promise<Booking>;
  /** Returns the car. Defaults to the current booking. Resolves with the returned booking. */
  returnBooking: (id?: string) => Promise<Booking>;
  setDraft: (patch: Partial<BookingDraft>) => void;
  /**
   * Begin (or resume) a draft for a car. A different car starts from an empty draft; the same car keeps its draft.
   * Dates that have already passed (pickup more than 1 hour ago) are dropped.
   */
  startDraft: (carId: string) => void;
  resetDraft: () => void;
  /** Forget everything (runs on logout). */
  clear: () => void;
}

/**
 * Counts sessions: it changes on logout and whenever another account signs in. A request remembers the number it
 * started with and drops its answer when the number moved on, so a late response never lands in someone else's session.
 */
let session = 0;
/** Counts loadCurrent calls; only the newest one may end the 'loading' state. */
let loadSeq = 0;
/** Counts bookings created or returned: a load that started earlier holds older data and must not overwrite them. */
let changes = 0;

/** No usable answer: the server may still have done the work (no response, a 5xx, or a 2xx that cannot be read). */
const isNoAnswer = (e: unknown): boolean =>
  isApiError(e) && (e.code === 'NETWORK_ERROR' || e.code === 'BAD_RESPONSE' || e.status >= 500);
const sameInstant = (a: string, b: string | null): boolean => !!b && new Date(a).getTime() === new Date(b).getTime();

export const useBookingStore = create<BookingState>()((set, get) => ({
  current: null,
  lastReturned: null,
  status: 'idle',
  error: null,
  draft: EMPTY_DRAFT,

  loadCurrent: async () => {
    const started = session;
    const seq = ++loadSeq;
    const changesAtStart = changes;
    set({ status: 'loading', error: null });
    try {
      const booking = await api.getCurrentBooking();
      if (started === session) {
        // A booking created or returned meanwhile is newer than this answer: keep it.
        set(changes === changesAtStart ? { current: booking, status: 'ready' } : { status: 'ready' });
      } else if (seq === loadSeq && get().status === 'loading') {
        set({ status: 'idle' }); // dropped by the session counter: never stay on 'loading'
      }
      return booking;
    } catch (e) {
      if (started === session) set({ status: 'error', error: e instanceof Error ? e.message : 'Something went wrong' });
      else if (seq === loadSeq && get().status === 'loading') set({ status: 'idle' });
      throw e;
    }
  },

  create: async () => {
    const { draft } = get();
    if (!draft.carId || !draft.pickupAt || !draft.returnAt || !draft.dropoffZoneId || !draft.cardId) {
      throw new Error('Booking draft is incomplete');
    }
    const started = session;
    const previousId = get().current?.id ?? null;
    let booking: Booking;
    try {
      booking = await api.createBooking({
        carId: draft.carId,
        pickupAt: draft.pickupAt,
        returnAt: draft.returnAt,
        dropoffZoneId: draft.dropoffZoneId,
        cardId: draft.cardId,
      });
    } catch (e) {
      if (!isNoAnswer(e)) throw e;
      // Another account may be signed in by now: never send the follow-up request with its token.
      if (started !== session) throw e;
      // No usable answer: the server may still have finished. Look at the real state before claiming anything.
      let found: Booking | null;
      try {
        found = await api.getCurrentBooking();
      } catch {
        throw new BookingOutcomeUnknownError('book');
      }
      // Only a booking that is this attempt's counts (an older active booking never does).
      const mine =
        found &&
        found.status === 'active' &&
        found.id !== previousId &&
        found.car.id === draft.carId &&
        found.dropoffZone.id === draft.dropoffZoneId &&
        sameInstant(found.pickupAt, draft.pickupAt) &&
        sameInstant(found.returnAt, draft.returnAt);
      // Not there now is only a snapshot (the server may still commit): never claim "not charged".
      if (!found || !mine) throw new BookingOutcomeUnknownError('book');
      booking = found;
    }
    if (started === session) {
      changes += 1;
      set({ current: booking, status: 'ready', error: null, draft: EMPTY_DRAFT });
    }
    return booking;
  },

  returnBooking: async (id) => {
    const target = id ?? get().current?.id;
    if (!target) throw new Error('No booking to return');
    const started = session;
    let booking: Booking;
    try {
      booking = await api.returnBooking(target);
    } catch (e) {
      if (!isNoAnswer(e)) throw e;
      if (started !== session) throw e;
      // No usable answer: the server may have returned the car anyway. Ask for this booking before claiming anything.
      let found: Booking;
      try {
        found = await api.getBooking(target);
      } catch {
        throw new BookingOutcomeUnknownError('return');
      }
      if (found.id !== target || found.status !== 'returned') throw new BookingOutcomeUnknownError('return');
      booking = found;
    }
    if (started === session) {
      changes += 1;
      set({ current: null, lastReturned: booking, status: 'ready', error: null });
    }
    return booking;
  },

  setDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
  startDraft: (carId) =>
    set((s) => {
      const base = s.draft.carId === carId ? s.draft : EMPTY_DRAFT;
      const pickup = base.pickupAt ? new Date(base.pickupAt).getTime() : null;
      const stale = pickup !== null && (!Number.isFinite(pickup) || pickup < Date.now() - STALE_PICKUP_MS);
      return { draft: { ...base, carId, ...(stale ? { pickupAt: null, returnAt: null } : {}) } };
    }),
  resetDraft: () => set({ draft: EMPTY_DRAFT }),
  clear: () => {
    session += 1;
    set({ current: null, lastReturned: null, status: 'idle', error: null, draft: EMPTY_DRAFT });
  },
}));

useAuthStore.subscribe((state, prev) => {
  if (prev.status === 'signedIn' && state.status === 'signedOut') useBookingStore.getState().clear();
  // Switching straight to another account: nothing of the first one stays.
  else if (prev.user && state.user?.id !== prev.user.id) useBookingStore.getState().clear();
  // Signing in (or the stored session being restored) starts a new session for requests that are still pending.
  else if (state.user?.id !== prev.user?.id) session += 1;
});
