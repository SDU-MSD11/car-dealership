# Feature: profile

The Profile tab and editing the account details.

## Public API (`src/features/profile/index.ts`)

| Export            | Route           | What it is                                                                          |
| ----------------- | --------------- | ----------------------------------------------------------------------------------- |
| `ProfileView`     | `/profile`      | Details, links to Rewards and Settings, and log out. Shows login when signed out    |
| `EditProfileForm` | `/profile/edit` | Name, email, phone and licence year                                                 |
| `ConfirmSheet`    | -               | Confirmation in a bottom sheet, also used by rewards and settings                   |

The feature has no store. The user comes from `useAuthStore`, and `setUser` saves the server's answer after a change.

## Conventions / notes

- Changing the email needs the current password, and the server signs out the user's other devices. The password field only shows when the email has changed.
- When the user is signed in but offline without a saved profile, `user` is null. Both screens show "Details unavailable".
- Use `ConfirmSheet` for confirmations, `Alert.alert` does nothing on web.
