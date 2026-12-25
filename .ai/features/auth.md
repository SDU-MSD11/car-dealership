# Feature: auth

Log in, create account, forgot password and reset password. The session itself is in the global `src/store/useAuthStore.ts`, because every feature uses it.

## Public API (`src/features/auth/index.ts`)

| Export                                              | What it is                                                                          |
| --------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `LoginRegisterRoute`                                | The login screen, used by the three login routes                                    |
| `LoginRegisterForm`                                 | All four modes in one form: `login`, `register`, `forgot`, `reset`                  |
| `AUTH_MODES`, `MIN_PASSWORD_LENGTH`, `RESET_NOTICE` | Form constants                                                                      |
| `loginHref(section, params)`, `LOGIN_ROUTES`        | Link to the login screen of a tab: `home`, `booking` or `profile`                   |
| `sanitizeNext`                                      | Accepts only the app's own routes as `next`                                         |
| `goBackOr(router, fallback)`                        | Back, or the fallback when there is no history                                      |
| `toFormError`, `isEmail`                            | Form helpers, also used by profile, rewards, settings and support                   |

## Session (`src/store/useAuthStore.ts`)

`status` is `loading`, `signedOut` or `signedIn`.

- The token and the user are saved with `storage`. `hydrate()` checks the token when the app starts.
- Being offline never signs the user out. The saved profile is used, and `user` is null when there is none. **Handle `signedIn` with `user === null`.**
- An `UNAUTHORIZED` answer clears the session. `INVALID_CREDENTIALS` does not.
- After changing the user or the points, call `setUser` with the new user.

## Login flow

1. Open login with `loginHref('profile', { next: '/profile/rewards' })`. Use the section of the tab the user is in, so Back works.
2. With `carId` the screen is step 2 of the booking ("Log in to book") and shows the car.
3. After login the user goes to `next`, otherwise to booking details for `carId`, otherwise back.

## Conventions / notes

- `next` comes from the URL. Always pass it through `sanitizeNext`, which returns null for anything that is not in `NEXT_ROUTES`.
- A new screen that can be a login target has to be added to `NEXT_ROUTES`. Never add a login route, it would loop.
- No emails are sent. The form tells the user that the reset code is in the development server's log.
- Server side (sessions, reset limits, password rules): `.ai/BACKEND.md`.
