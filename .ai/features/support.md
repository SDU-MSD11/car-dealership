# Feature: support

The Support tab (`/support`): contact form, opening hours and roadside help. Works signed out too.

## Public API (`src/features/support/index.ts`)

| Export                                                 | What it is                                              |
| ------------------------------------------------------ | ------------------------------------------------------- |
| `SupportForm`                                          | The screen                                              |
| `SUPPORT_PHONE`, `OPENING_HOURS`, `MESSAGE_MAX_LENGTH` | From `constants.ts`, the only place they are defined     |
| `telUrl`                                               | Phone number to a `tel:` link                           |

## Conventions / notes

- **`SUPPORT_PHONE` (`+45 00 00 00 00`) is a placeholder.** Replace it before the app is used for real.
- Messages are saved in the `support_messages` table. Nobody is notified and there is no screen to read them.
- Name, email and booking number are filled in from the account and the active booking, but never over something the user has typed.
- Everything is emptied when the user changes, and a late answer for an earlier user is dropped.
