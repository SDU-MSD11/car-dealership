# Feature: booking

Booking a car, the current booking, returning the car and the receipt.

## Flow

| Step                  | Route                          | View                  |
| --------------------- | ------------------------------ | --------------------- |
| 1 of 3, choose a car  | `/home/car-details`            | In the route file     |
| 2 of 3, log in        | `/home/login-register`         | See `auth.md`. Skipped when signed in |
| 3 of 3, details       | `/home/booking-details`        | `BookingDetailsView`  |
| Card declined         | `/home/booking-failed`         | `BookingFailedView`   |
| Booked                | `/booking/confirmation`        | `ConfirmationView`    |
| Receipt               | `/booking/receipt`             | `ReceiptView`         |
| Current booking       | `/current-booking`             | `CurrentBookingView`  |
| Return                | `/booking/return-system`       | `ReturnSystemView`    |
| Returned              | `/booking/return-confirmed`    | `ReturnConfirmedView` |

The public API (`src/features/booking/index.ts`) exports these views, the store, the hooks and their building blocks. Other features use `useBookingStore`, `useDueBooking` and `DueBookingBanner`.

## Store (`store/useBookingStore.ts`)

State: `current` (active booking), `lastReturned`, `status`, `error` and `draft` (car, dates, drop-off zone and card).

- `startDraft(carId)` keeps the draft for the same car and starts over for another one. Dates that have passed are dropped.
- `create()` books the draft, `returnBooking()` returns the car. Both check the real state when the server gives no usable answer, see below.
- Everything is cleared when the user signs out or another account signs in.

### When the server does not answer

The server may have booked the car although the answer was lost. On `NETWORK_ERROR`, `BAD_RESPONSE` or a 5xx the store therefore asks the server what happened:

- The booking or return is there: continue as normal.
- It is not there, or the question fails too: throw `BookingOutcomeUnknownError`. The screen tells the user to check Booking before trying again.

**Never tell the user they were not charged in this case.** Only the declined card screen may say that.

## Hooks

| Hook                | Use                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| `useCurrentBooking` | The active booking, loaded again every time the screen is shown                                 |
| `useBookingById`    | From the store when it was just booked or returned, otherwise from the server                   |
| `useDueBooking`     | The active booking when it is due today or overdue and return reminders are on, otherwise null  |
| `useNow`            | The current time, updated on an interval                                                        |

## Conventions / notes

- **Price:** the server calculates it. "Book car" only works with a finished quote for exactly the chosen car and dates. If the final total differs, the confirmation screen says so (`quoted` parameter).
- **Change card:** after a declined card the user returns to the same draft with `sheet=card`, which opens the card list.
- **Late return:** `extraToPay` is not part of `total` and has not been charged. Always show it as "still to pay".
- **Points:** `pointsEarned` repeats the server's rule to show the points. Change both together (`server/src/services/pricing.ts`).
- **Limits:** 30 days and 90 days ahead are also in `utils/schedule.ts` and `src/utils/api/types.ts`. The server decides.
- **States:** wrap new booking screens in `BookingGate`. It handles signed out, loading, error and empty.
- **Receipt:** a text file on web, the share sheet on phones. It is not sent by email.
- **Payment is simulated.** A card ending in `0002` is always declined, the demo user has one.
- Price, booking and reward rules: `.ai/BACKEND.md`.
