# Feature: payments

Saved payment cards. Used in Settings (manage) and in booking details (choose). Payments are simulated.

## Public API (`src/features/payments/index.ts`)

| Export                | What it is                                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------- |
| `PaymentCardManager`  | List, add, delete and make default. With `onSelect` it is also a card picker, where expired cards are disabled |
| `CardForm`            | Card number and expiry                                                                                |
| `usePaymentCardStore` | `cards`, `status`, `error`, `load`, `add`, `remove`, `makeDefault`, `clear`                           |
| Card helpers          | `validateCardForm`, `toCardInput`, `isCardExpired`, `detectBrand`, formatting and more (`utils/card.ts`) |

## CRITICAL: Card data

- The full card number may only exist in `CardForm`'s own state. Never put it in a store, a route parameter, storage, a log or a request.
- Only brand, last 4 digits and expiry leave the form, through `toCardInput`. The store and the server check this again.
- Never ask for a CVC.

## Conventions / notes

- A new card becomes the default. When the default card is deleted, the newest remaining card takes over.
- The form keeps what was typed when saving fails and is emptied when it succeeds.
- A card is valid through the last day of its expiry month.
- The store is cleared when the user signs out or another account signs in.
- A real payment provider would replace `CardForm` and the check in `server/src/services/bookings.service.ts`.
