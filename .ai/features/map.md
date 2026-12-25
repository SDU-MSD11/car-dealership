# Feature: map

The map with price pins on Home and on the expanded map screen, and the user's position. It is a Leaflet page with OpenStreetMap tiles, recoloured to match the design.

## Public API (`src/features/map/index.ts`)

| Export                             | What it is                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------------- |
| `DealershipMap`                    | The map. Props: `pins`, `selectedId`, `onSelectPin`, `onPressMap`, `zoomControl`, `attributionInset`, `className`, `style` |
| `useMapStore`, `FALLBACK_REGION`   | Region and position (types `MapRegion`, `UserLocation`, `MapPermissionStatus`)     |
| `MapPin` (type)                    | `{ id, latitude, longitude, label }`                                               |

## Store (`store/useMapStore.ts`)

State: `region`, `accuracy`, `userLocation`, `permissionStatus`, `isLoading`, `error`.

- `FALLBACK_REGION` is Israels Plads, the same point the server measures from when it gets no position.
- `requestLocation()` runs when a map is shown. Once it is granted or denied it does nothing more that session, so it never moves a map the user has already panned.
- `locate()` is "Near me": always a fresh position. It returns null when there is none. Denied permission also moves the map to the fallback region.
- Both maps share `region`, so they show the same place.

## How it works

| File                           | Role                                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| `components/DealershipMap.tsx` | Connects the store and the pins to the page                                              |
| `components/MapFrame.tsx`      | Phones: the page in a `WebView`. Starts a new one when the system has killed it          |
| `components/MapFrame.web.tsx`  | Web: the page in a sandboxed `iframe`                                                    |
| `utils/html.ts`                | Builds the page: Leaflet 1.9.4 from unpkg with integrity hashes, CSP and the recolouring |
| `utils/messages.ts`            | The messages between app and page, checked on both sides                                 |
| `utils/tiles.ts`               | Reads and checks the `EXPO_PUBLIC_MAP_*` tile settings                                   |

- App to page: `state` (pins, selection, position) and `view` (move the map).
- Page to app: `ready`, `move`, `pin`, `tap`, `error` and `tiles` (tiles load again after an error).
- When Leaflet or the tiles cannot load, a note replaces the map. The car list still works.

## Screens

| Route                | Behavior                                                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `/`                  | The map runs under the sheet, and `attributionInset` keeps the credit visible above it. Tapping the map opens the expanded map              |
| `/home/expanded-map` | Zoom buttons, and the selected car with "View car"                                                                                         |

The screens make the pins from the cars in `useCarStore`. This feature knows nothing about cars.

## Conventions / notes

- Never rebuild the page on pan, zoom or new pins. Send a message instead, a rebuild reloads the map.
- Never put text into the page's HTML. Pins are sent as messages and shown with `textContent`.
- A new external address has to be allowed in the CSP in `html.ts`.
- The OpenStreetMap credit must stay visible. It opens in the browser and may not navigate the map.
- The public OpenStreetMap tiles are for light development use only. A released app needs its own tile provider, see `README.md`.
- Not tried on a real phone yet, including the recovery after the system kills the `WebView`.
