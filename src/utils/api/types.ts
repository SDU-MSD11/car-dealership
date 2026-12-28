/** Types mirroring the API contract exactly (see the backend contract). Timestamps are ISO 8601 UTC strings. */

export type TextSize = 'normal' | 'large' | 'extraLarge';
export type Fuel = 'petrol' | 'diesel' | 'electric' | 'hybrid';
export type Transmission = 'Manual' | 'Automatic';
export type CarSize = 'small' | 'medium' | 'large';
export type CarIllustrationVariant = 'blue' | 'white' | 'dark';
export type CarSort = 'distance' | 'price' | 'seats';
export type BookingStatus = 'active' | 'returned';
export type CardBrand = 'Visa' | 'Mastercard' | 'Card';
export type RewardKind = 'discount50' | 'biggerCar' | 'freeDay';

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'INVALID_CREDENTIALS'
  | 'CARD_DECLINED'
  | 'NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'CAR_UNAVAILABLE'
  | 'ACTIVE_BOOKING_EXISTS'
  | 'NOT_ENOUGH_POINTS'
  | 'RATE_LIMITED'
  | 'INTERNAL'
  /** Client side only: no response (offline, timeout, DNS). */
  | 'NETWORK_ERROR'
  /** Client side only: a 2xx answer that is not a JSON object (proxy page, cut-off body). */
  | 'BAD_RESPONSE';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  /** Year, e.g. 2031 */
  licenceValidUntil: number | null;
  points: number;
}

export interface Zone {
  id: string;
  /** "Zone B" */
  name: string;
  /** "Israels Plads" */
  place: string;
  latitude: number;
  longitude: number;
}

export interface Car {
  id: string;
  maker: string;
  model: string;
  plate: string;
  pricePerDay: number;
  seats: number;
  fuel: Fuel;
  transmission: Transmission;
  largeBags: number;
  size: CarSize;
  illustration: CarIllustrationVariant;
  description: string;
  latitude: number;
  longitude: number;
  zone: Zone;
  distanceMeters: number;
  walkMinutes: number;
}

export interface PaymentCard {
  id: string;
  brand: CardBrand;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
}

export interface QuoteReward {
  id: string;
  kind: string;
  title: string;
  discount: number;
}

export interface Quote {
  days: number;
  pricePerDay: number;
  subtotal: number;
  reward: QuoteReward | null;
  total: number;
}

export interface Booking {
  id: string;
  /** "RK-20418" */
  number: string;
  status: BookingStatus;
  car: Car;
  pickupZone: Zone;
  dropoffZone: Zone;
  pickupAt: string;
  returnAt: string;
  returnedAt: string | null;
  days: number;
  pricePerDay: number;
  subtotal: number;
  discount: number;
  total: number;
  extraToPay: number;
  card: { brand: CardBrand; last4: string };
  paidAt: string;
  /** Number with 2 decimals (total * 0.2). */
  vatIncluded: number;
}

export interface Settings {
  returnReminders: boolean;
  offers: boolean;
  textSize: TextSize;
  highContrast: boolean;
  language: 'en';
}

export interface Reward {
  id: string;
  kind: RewardKind;
  title: string;
  subtitle: string;
  cost: number;
  illustration: 'tag' | 'white' | 'dark';
}

export interface AvailableReward {
  id: string;
  kind: RewardKind;
  title: string;
}

// ---- Request / response shapes ----

export interface AuthResponse {
  token: string;
  user: User;
}

export interface UpdateMeInput {
  name?: string;
  email?: string;
  phone?: string | null;
  licenceValidUntil?: number | null;
  /** Required by the server only when `email` changes. */
  currentPassword?: string;
}

/** The pickup date can be at most this many days ahead (else VALIDATION_ERROR on fields.pickupAt). */
export const MAX_PICKUP_DAYS_AHEAD = 90;

export interface AddCardInput {
  brand: CardBrand;
  last4: string;
  expMonth: number;
  expYear: number;
}

export interface ListCarsParams {
  lat?: number;
  lng?: number;
  q?: string;
  /** One or several; sent comma separated. */
  fuel?: Fuel | Fuel[];
  transmission?: Transmission;
  minSeats?: number;
  maxPrice?: number;
  sort?: CarSort;
}

export interface QuoteInput {
  carId: string;
  pickupAt: string;
  returnAt: string;
}

export interface CreateBookingInput extends QuoteInput {
  dropoffZoneId: string;
  cardId: string;
}

export interface RewardsResponse {
  points: number;
  rewards: Reward[];
  available: AvailableReward[];
}

export interface RedeemResponse {
  points: number;
  available: AvailableReward[];
}

export interface SupportMessageInput {
  message: string;
  name: string;
  email: string;
  bookingNumber?: string;
}
