# Feature: cars

Finding and choosing a car: the list on Home, search, filters, the full list, car details, and the car drawings used across the app.

## Public API (`src/features/cars/index.ts`)

| Export                                                  | What it is                                                                    |
| ------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `useCarStore`, `DEFAULT_FILTERS`, `activeFilterCount`   | Store and filter helpers (types `CarFilters`, `CarLoadStatus`)                |
| `CarCard`                                               | Result card with price and "View car". Takes `onPress`, does not navigate     |
| `CarPreviewList`                                        | First 3 cars, selected car first, and "View more results"                     |
| `CarPaginatedList`                                      | Full list, 5 cars per page                                                    |
| `CarFilterForm`                                         | Sort, fuel, gearbox, seats and price                                          |
| `CarSummaryCard`                                        | Tinted car banner for booking, login and result screens                       |
| `CarSpecGrid`, `IncludedList`                           | Parts of the car details screen                                               |
| `CarIllustration`                                       | SVG car: `blue`, `white` or `dark`                                            |
| `goBack`                                                | Back, or Home when there is no history                                        |

The `Car` type comes from `@/utils/api`, not from this feature. `CarResultsGate` (loading, error and empty states) is internal.

## Store (`store/useCarStore.ts`)

State: `cars`, `status`, `error`, `query`, `filters`, `sort`, `selectedCarId`, `coords`.

- `load(coords?)` asks the server with the current query, filters, sort and position. Filtering and sorting happen on the server. `load()` keeps the last position, `load(null)` clears it and the server measures from Israels Plads.
- Only the newest request may change the list.
- The setters (`setQuery`, `setFilters`, `setSort`, ...) do **not** load. Call `load()` afterwards.
- `selectedCarId` is shared by the map and the list, and is cleared when the car is no longer in the results.

## Screens

| Route                   | Behavior                                                                                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                     | Map, search (350 ms delay), "Near me", "Due today" card and `CarPreviewList`. Reloads when shown. Tapping a selected price pin opens the car        |
| `/home/full-car-list`   | `CarPaginatedList` with a Filters button                                                                                                           |
| `/home/filter-sort`     | `CarFilterForm`. Every change is applied and reloads at once, so the button can show the number of cars. Reset also resets the sorting              |
| `/home/car-details?id=` | Step 1 of 3. "Choose this car" starts the booking draft and opens booking details, through login (step 2) when signed out                          |

The server leaves booked cars out of the list but still answers `GET /cars/:id`. Car details uses that to show "This car is already booked".

## Conventions / notes

- Keep the parameter names `id` (car details) and `carId` (booking and login), other screens depend on them.
- Show prices, seats and walking time with `@/utils/format`.
- Preview count and page size are `PREVIEW_COUNT` and the `pageSize` prop, not store state.
- A new car needs an `illustration` in the seed. A new drawing needs a new variant in the server, the database check, `types.ts` and `CarIllustration`.
- Tests use `makeCar` and `CARS` from `__mocks__/carFixtures.ts`.
