# Overview

`./server/` is a REST API in TypeScript: Express 5, `pg` (plain SQL, no ORM), zod and PostgreSQL 16. It is its own npm package with its own `package.json`, `tsconfig.json` and tests. Only the database runs in Docker, the Node server runs on the host.

Setup, commands, environment variables, rate limits and `TRUST_PROXY` are described in `README.md` and `server/.env.example`. They are not repeated here.

## Structure

```
server/
├── migrations/         # 001_init.sql, 002_..., applied in name order
├── src/
│   ├── server.ts       # Starts the server, hourly cleanup, shutdown
│   ├── app.ts          # createApp(): middleware and routes, does not listen (tests use it directly)
│   ├── config.ts       # Validates the environment
│   ├── context.ts      # AppContext: pool, config, now()
│   ├── errors.ts       # AppError and the error codes
│   ├── mappers.ts      # Database rows to API objects
│   ├── logger.ts
│   ├── routes/         # Validation (zod) and HTTP status, nothing else
│   ├── services/       # Business rules and SQL
│   ├── http/           # authenticate, rate limits, validation helpers, error handler
│   ├── lib/            # crypto, geo
│   └── db/             # pool and transactions, migrate, seed
└── tests/
```

# Endpoints

Everything is under `/api`. "User" means a bearer token is required.

| Method and path                  | Access   | Answer                                                             |
| -------------------------------- | -------- | ------------------------------------------------------------------ |
| `GET /health`                    | Public   | `{ ok }`                                                           |
| `POST /auth/register`            | Public   | 201 `{ token, user }`                                              |
| `POST /auth/login`               | Public   | `{ token, user }`                                                  |
| `POST /auth/logout`              | User     | 204                                                                |
| `POST /auth/forgot-password`     | Public   | 202 `{ ok }`, also when the email is unknown                       |
| `POST /auth/reset-password`      | Public   | 204, signs out every session                                       |
| `GET`, `PATCH`, `DELETE /me`     | User     | `{ user }`, `{ user }`, 204 (delete needs `password`)              |
| `GET`, `PATCH /me/settings`      | User     | `{ settings }`                                                     |
| `GET`, `POST /me/cards`          | User     | `{ cards }`, 201 `{ card }`                                        |
| `PATCH`, `DELETE /me/cards/:id`  | User     | `{ card }` (only `{ isDefault: true }`), 204                       |
| `GET /cars`                      | Public   | `{ cars }`, query: `lat lng q fuel transmission minSeats maxPrice sort` |
| `GET /cars/:id`                  | Public   | `{ car }`, also for a booked car                                   |
| `GET /zones`                     | Public   | `{ zones }`                                                        |
| `POST /bookings/quote`           | User     | `{ quote }`                                                        |
| `POST /bookings`                 | User     | 201 `{ booking }`                                                  |
| `GET /bookings/current`          | User     | `{ booking }`, null when there is none                             |
| `GET /bookings/:id`              | User     | `{ booking }`, 404 for another user's booking                      |
| `POST /bookings/:id/return`      | User     | `{ booking }`, returning twice gives the same answer               |
| `GET /rewards`                   | User     | `{ points, rewards, available }`                                   |
| `POST /rewards/:id/redeem`       | User     | `{ points, available }`                                            |
| `POST /support/messages`         | Optional | 201 `{ id }`                                                       |

Field names and types are in `src/utils/api/types.ts`. Timestamps are ISO 8601 in UTC, prices are whole kroner (`vatIncluded` has 2 decimals).

## Errors

Always `{ error: { code, message, fields? } }`. Throw `AppError`, the status follows from the code.

| Status | Codes                                                                             |
| ------ | --------------------------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR` (with `fields`)                                                |
| 401    | `UNAUTHORIZED` (no valid session), `INVALID_CREDENTIALS` (wrong password)         |
| 402    | `CARD_DECLINED`                                                                   |
| 404    | `NOT_FOUND`                                                                       |
| 409    | `EMAIL_TAKEN`, `CAR_UNAVAILABLE`, `ACTIVE_BOOKING_EXISTS`, `NOT_ENOUGH_POINTS`    |
| 429    | `RATE_LIMITED`                                                                    |
| 500    | `INTERNAL`                                                                        |

`INVALID_CREDENTIALS` is separate from `UNAUTHORIZED` on purpose: the app signs the user out on `UNAUTHORIZED`, a mistyped password must not do that.

# Business rules

**Price** (`services/pricing.ts`)
- A rental is billed per started 24 hours, at least 1 and at most 30 days. Fri 10:00 to Sun 18:00 is 3 days.
- Pickup can be at most 90 days ahead and at most 1 hour in the past.
- VAT (25%) is included in the total.
- The quote is only a preview. The price is calculated again when the car is booked.

**Booking** (`services/bookings.service.ts`)
- A user has at most one active booking. A car with an active booking is missing from `GET /cars` and cannot be booked for other dates either.
- Payment is simulated. A card ending in `0002` is always declined, an expired card is a validation error.
- Returning moves the car to the drop-off zone. Each started day after the agreed time is added to `extraToPay`, which is not charged.

**Points and rewards** (`services/rewards.service.ts`)
- A return earns 1 point per 10 kr, for the share of the booked days that was used. A started day counts, returning before the pickup time earns nothing.
- Redeeming spends the points immediately. The oldest redeemed reward that lowers the price is used on the next booking, one per booking.

| Reward       | Effect                                                         |
| ------------ | -------------------------------------------------------------- |
| `discount50` | 50 kr off                                                      |
| `biggerCar`  | A large car costs at most 349 kr per day                       |
| `freeDay`    | One day free in a small car                                    |

**Accounts** (`services/auth.service.ts`, `services/users.service.ts`)
- Sessions last 30 days. Changing the email needs the current password and signs out the other sessions.
- A reset code has 6 digits and lasts 15 minutes. Limits per account: 5 guesses per code, 5 codes and 10 guesses per hour.
- There is no mail provider. The reset code is only written to the server log in development and test, so password reset does not work in production yet.
- Deleting an account needs the password and is refused while a booking is active.

# Database

- Change the schema with a new file in `migrations/`. Never edit a migration that has been applied, it will not run again.
- Rules that must always hold are constraints in the database as well: one active booking per user, no overlapping active bookings for a car, one default card, points never below 0.
- `npm run seed` can be run again. It adds missing zones and cars, refreshes the rewards and creates the demo user (only in development and test). It does not reset existing data: after a return a car stays where it was dropped off.

# DOs & DON'Ts

| Rule                                                                                       | Why                                                                                        |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| **DO** validate all input with `parse()` and a `z.strictObject`                            | Unknown fields are rejected, and errors get the right format.                              |
| **DO** use SQL parameters, and a whitelist for column names                                | Prevents SQL injection.                                                                    |
| **DO** use `withTransaction` for changes that belong together, and lock user before car    | The same lock order everywhere prevents deadlocks.                                         |
| **DO** use `ctx.now()` for the current time                                                | Tests move the clock.                                                                      |
| **DO** filter on the user id in every query for user data                                  | Nobody can read another user's data by guessing an id.                                     |
| **DON'T** hash or verify a password inside a transaction                                   | It takes a few hundred milliseconds and would hold the row locks.                          |
| **DON'T** log tokens, passwords, card data or request bodies                               | The reset code in development is the only exception.                                       |
| **DON'T** accept or store a full card number or CVC                                        | Only brand, last 4 digits and expiry may reach the server.                                 |
| **DON'T** store session tokens or reset codes as plain text                                | Only their hashes are in the database. Passwords use scrypt.                               |

# Tests

`npm --prefix server test` uses Jest and supertest against a real PostgreSQL, so the Docker database has to be running.

- The tests create and use their own database, `rental_test`, and refuse any name that does not end in `_test`. Development data is not touched.
- `tests/helpers.ts` has `setup()` (clean, seeded database with a movable clock), `registerUser`, `addCard`, `book` and more.
- Rate limits are off unless a test turns them on.
- The root `npm run test:ci` and the GitHub workflow do not run these tests.
