# Overview

The app follows the Hi-fi wireframe in Figma: https://www.figma.com/design/2lf1M5Gt99UMoX0mMcvlI4/Cast-1--Wireframe?node-id=91-182

Build screens from the components and tokens below. Add a new one only when nothing here fits.

# Tokens

The values live in `src/utils/theme.ts`. `tailwind.config.js` points to CSS variables, and `ThemeProvider` sets them while the app runs, so text size and high contrast change every screen at once.

| Kind        | Classes                                                                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Surfaces    | `bg-page`, `bg-card`, `bg-surface`, `bg-tint`, `bg-dark`                                                                                  |
| Text        | `text-ink`, `text-ink-soft`, `text-link`, `text-on-dark`                                                                                  |
| Borders     | `border-line` (dividers), `border-outline` (controls and raised cards)                                                                    |
| Status      | `positive`, `negative`, `caution`, each with a `-soft` background                                                                         |
| Font size   | `text-caption` 12, `text-small` 14, `text-body` 16, `text-subheading` 18, `text-heading` 20, `text-title` 24, `text-display` 28, `text-result` 30 |
| Radius      | `rounded-button` 12, `rounded-card` 16, `rounded-sheet` 24                                                                                |
| Height      | `min-h-touch` 44, `min-h-button` 56                                                                                                       |

- A new colour goes into `lightColors` and `highContrastColors` in `theme.ts`, `:root` in `global.css` and `tailwind.config.js`.
- The numbered palettes (`primary-500` and so on) do not react to high contrast. Use the names above.
- The app is light only. There is no dark mode.
- The font is Atkinson Hyperlegible Next (400, 600, 700), loaded in `src/app/_layout.tsx`. Use `font-body`, `font-body-semibold` and `font-body-bold`, not `font-bold`.

# Components

Import from `@/components/ui` and `@/components/layout`.

| Component                                    | Use it for                                                                                         |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `Screen`                                     | Every normal page: title, optional step bar, scrolling body, pinned `footer`                        |
| `AppText`                                    | All text. `variant` is the size, `tone` the colour                                                 |
| `Button`                                     | `primary` (dark) or `outline`. `loading` also disables it                                          |
| `LinkText`                                   | Text link                                                                                          |
| `TextField`                                  | Labelled input with error text, password show/hide and multiline                                   |
| `Toggle`, `Checkbox`, `Chip`, `SegmentSlider` | Choices                                                                                           |
| `Card`                                       | `muted`, `tint` or `raised` (hard 4px bottom shadow)                                               |
| `ListRow`, `InfoList`, `InfoRow`             | Rows with an icon and action, and label/value rows                                                 |
| `Accordion`                                  | Sections that open and close                                                                       |
| `StatusBanner`                               | Success, danger and warning boxes                                                                  |
| `LoadingState`, `ErrorState`, `EmptyState`   | The three states every screen with data needs                                                      |
| `BottomSheet`                                | Pickers and forms on top of a screen                                                               |
| `ConfirmSheet` (`@/features/profile`)        | Confirmations. `Alert.alert` does nothing on web                                                   |
| `Icon`                                       | SVG icons by name. Set `tone`, not `color`, so high contrast keeps working                         |

# Conventions

- **Layout:** 16px side padding and 12px between blocks. `Screen` does both.
- **Inline styles:** only for values that are calculated while the app runs (safe area, map height, progress width). Everything else is `className`.
- **Primary button:** dark is for the main action, everything else is outlined. The car buttons on Home become outlined while the "Due today" card is showing.
- **Accessibility:** touch targets are at least 44px, every control has a role and a label, and errors use `accessibilityRole="alert"`. Check new screens at "Extra large" text and high contrast.
- **Text:** English only, and never promise something the app does not do. That is why some wording differs from Figma: no email receipts are sent and no car is held for 10 minutes.
- **Keyboard:** `Screen` and `BottomSheet` already move their content above the keyboard. Elsewhere use `useKeyboardOverlap`, not `KeyboardAvoidingView`, which does not react on Android with edge-to-edge. This has not been tried on a real phone yet.

# Illustrations

Cars (`CarIllustration`) and icons are SVGs redrawn by hand from images of the design, because the original vectors could not be exported. A car has one of three drawings: `blue`, `white` or `dark`.
