import { request } from './client';
import type { RequestOptions } from './client';
import type {
  AddCardInput,
  AuthResponse,
  Booking,
  Car,
  CreateBookingInput,
  ListCarsParams,
  PaymentCard,
  Quote,
  QuoteInput,
  RedeemResponse,
  RewardsResponse,
  Settings,
  SupportMessageInput,
  UpdateMeInput,
  User,
  Zone,
} from './types';

const toQuery = (p: ListCarsParams = {}) => ({
  lat: p.lat,
  lng: p.lng,
  q: p.q?.trim() || undefined,
  fuel: Array.isArray(p.fuel) ? p.fuel.join(',') : p.fuel,
  transmission: p.transmission,
  minSeats: p.minSeats,
  maxPrice: p.maxPrice,
  sort: p.sort,
});

/** One typed function per contract endpoint. All reject with ApiError. */
export const api = {
  health: () => request<{ ok: true }>('/health', { auth: false }),

  // auth
  register: (input: { name: string; email: string; password: string }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: input, auth: false }),
  login: (input: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: input, auth: false }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  forgotPassword: (input: { email: string }) =>
    request<{ ok: true }>('/auth/forgot-password', { method: 'POST', body: input, auth: false }),
  resetPassword: (input: { email: string; code: string; password: string }) =>
    request<void>('/auth/reset-password', { method: 'POST', body: input, auth: false }),

  // me
  getMe: async (options?: Pick<RequestOptions, 'timeoutMs' | 'signal'>) =>
    (await request<{ user: User }>('/me', options)).user,
  updateMe: async (input: UpdateMeInput) => (await request<{ user: User }>('/me', { method: 'PATCH', body: input })).user,
  deleteMe: (input: { password: string }) => request<void>('/me', { method: 'DELETE', body: input }),
  getSettings: async () => (await request<{ settings: Settings }>('/me/settings')).settings,
  updateSettings: async (input: Partial<Settings>) =>
    (await request<{ settings: Settings }>('/me/settings', { method: 'PATCH', body: input })).settings,
  listCards: async () => (await request<{ cards: PaymentCard[] }>('/me/cards')).cards,
  addCard: async (input: AddCardInput) =>
    (await request<{ card: PaymentCard }>('/me/cards', { method: 'POST', body: input })).card,
  setDefaultCard: async (id: string) =>
    (await request<{ card: PaymentCard }>(`/me/cards/${encodeURIComponent(id)}`, { method: 'PATCH', body: { isDefault: true } }))
      .card,
  deleteCard: (id: string) => request<void>(`/me/cards/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // cars and zones (public)
  listCars: async (params?: ListCarsParams) =>
    (await request<{ cars: Car[] }>('/cars', { query: toQuery(params), auth: false })).cars,
  getCar: async (id: string, coords?: { lat?: number; lng?: number }) =>
    (await request<{ car: Car }>(`/cars/${encodeURIComponent(id)}`, { query: { lat: coords?.lat, lng: coords?.lng }, auth: false }))
      .car,
  listZones: async () => (await request<{ zones: Zone[] }>('/zones', { auth: false })).zones,

  // bookings
  quoteBooking: async (input: QuoteInput) =>
    (await request<{ quote: Quote }>('/bookings/quote', { method: 'POST', body: input })).quote,
  createBooking: async (input: CreateBookingInput) =>
    (await request<{ booking: Booking }>('/bookings', { method: 'POST', body: input })).booking,
  getCurrentBooking: async () => (await request<{ booking: Booking | null }>('/bookings/current')).booking,
  getBooking: async (id: string) => (await request<{ booking: Booking }>(`/bookings/${encodeURIComponent(id)}`)).booking,
  returnBooking: async (id: string) =>
    (await request<{ booking: Booking }>(`/bookings/${encodeURIComponent(id)}/return`, { method: 'POST' })).booking,

  // rewards
  getRewards: () => request<RewardsResponse>('/rewards'),
  redeemReward: (id: string) => request<RedeemResponse>(`/rewards/${encodeURIComponent(id)}/redeem`, { method: 'POST' }),

  // support (optional auth: the token is sent when signed in)
  sendSupportMessage: async (input: SupportMessageInput) =>
    (await request<{ id: string }>('/support/messages', { method: 'POST', body: input })).id,
};

export type Api = typeof api;
