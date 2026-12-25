# Feature: rewards

Points and the rewards they can be used for (`/profile/rewards`).

## Public API (`src/features/rewards/index.ts`)

| Export         | What it is                                                                               |
| -------------- | ---------------------------------------------------------------------------------------- |
| `RewardsView`  | Balance, the rewards, the redeemed ones waiting for the next booking, and confirmation   |
| `RewardCard`   | One reward. Disabled, with the missing points, when the user cannot afford it            |
| `formatPoints` | `1250` becomes `1,250`                                                                   |

The feature has no store. `RewardsView` loads `GET /rewards` and keeps the result in its own state.

## Conventions / notes

- Points are earned when a car is returned and spent as soon as a reward is redeemed. A redeemed reward is used on the next booking it can lower the price of.
- The rewards, their prices and their effect are decided by the server: the list in `server/src/db/seed.ts`, the effect in `server/src/services/pricing.ts`.
- Redeeming also updates the points in `useAuthStore`.
- The screen stays mounted in its tab, so its state is reset when the user changes, and a late answer for another user is dropped.
- A new kind of reward needs changes in the server's pricing, the database check, the seed and `RewardKind` in `src/utils/api/types.ts`.
