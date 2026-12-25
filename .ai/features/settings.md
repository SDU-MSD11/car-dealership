# Feature: settings

Notifications, display, language, payment cards and privacy (`/profile/settings`). Works signed out too, except for payment cards and deleting the account.

## Public API (`src/features/settings/index.ts`)

| Export               | What it is                                                                   |
| -------------------- | ---------------------------------------------------------------------------- |
| `SettingsView`       | The screen. Every change applies at once, there is no save button            |
| `DeleteAccountSheet` | Needs the password and a checkbox. Refused while a booking is active         |
| `TEXT_SIZE_OPTIONS`  | Normal, Large and Extra large                                                |

## Preferences (`src/store/usePreferencesStore.ts`)

A global store, because text size and contrast affect the whole app and return reminders affect Home.

- `update(patch)` changes the setting at once, saves it on the device and sends it to the server when signed in.
- Changes that could not be sent are kept as `pending` and sent later, only to the account they belong to.
- Settings chosen while signed out are kept and given to the account that signs in next.
- After login the server's values are used, except for changes that are still pending.
- On sign out `returnReminders` and `offers` go back to default. Text size, contrast and language stay on the device.

**A new setting** needs: a migration, `server/src/services/users.service.ts`, the schema in `server/src/routes/me.ts`, `settingsDto` in `server/src/mappers.ts`, `Settings` in `src/utils/api/types.ts` and `DEFAULT_SETTINGS`. Add it to `ACCOUNT_KEYS` if it must not stay on the device after sign out.

## Conventions / notes

- "Return reminders" controls the "Due today" card on Home. There are no push notifications.
- "Offers" is only saved, nothing is sent.
- English is the only language.
- When the app starts to store something new about the user, update the privacy text in `SettingsView`.
