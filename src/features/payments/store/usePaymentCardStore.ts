import { create } from 'zustand';
import { api } from '@/utils/api';
import type { AddCardInput, PaymentCard } from '@/utils/api';
import { useAuthStore } from '@/store/useAuthStore';

export type CardLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface PaymentCardState {
  cards: PaymentCard[];
  status: CardLoadStatus;
  error: string | null;
  load: () => Promise<PaymentCard[]>;
  /** Saves brand, last4 and expiry only. The new card becomes the default. */
  add: (input: AddCardInput) => Promise<PaymentCard>;
  remove: (id: string) => Promise<void>;
  makeDefault: (id: string) => Promise<void>;
  clear: () => void;
}

/** Changes on logout and account switches; answers of requests from an earlier session are dropped. */
let session = 0;

export const usePaymentCardStore = create<PaymentCardState>()((set, get) => ({
  cards: [],
  status: 'idle',
  error: null,

  load: async () => {
    const started = session;
    set({ status: 'loading', error: null });
    try {
      const cards = await api.listCards();
      if (started === session) set({ cards, status: 'ready' });
      return cards;
    } catch (e) {
      if (started === session) set({ status: 'error', error: e instanceof Error ? e.message : 'Something went wrong' });
      throw e;
    }
  },

  add: async (input) => {
    // Defence in depth: whatever the caller passes, only these four fields are sent.
    const card = await api.addCard({
      brand: input.brand,
      last4: input.last4,
      expMonth: input.expMonth,
      expYear: input.expYear,
    });
    await get().load().catch(() => undefined);
    return card;
  },

  remove: async (id) => {
    await api.deleteCard(id);
    await get().load().catch(() => undefined);
  },

  makeDefault: async (id) => {
    await api.setDefaultCard(id);
    await get().load().catch(() => undefined);
  },

  clear: () => {
    session += 1;
    set({ cards: [], status: 'idle', error: null });
  },
}));

useAuthStore.subscribe((state, prev) => {
  if (prev.status === 'signedIn' && state.status === 'signedOut') usePaymentCardStore.getState().clear();
  else if (prev.user && state.user?.id !== prev.user.id) usePaymentCardStore.getState().clear();
  else if (state.user?.id !== prev.user?.id) session += 1;
});
