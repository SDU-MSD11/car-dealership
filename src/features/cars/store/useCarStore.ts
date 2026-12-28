import { create } from 'zustand';
import { api } from '@/utils/api';
import type { Car, CarSort, Fuel, ListCarsParams, Transmission } from '@/utils/api';

export interface CarFilters {
  fuel: Fuel[];
  transmission: Transmission | null;
  minSeats: number | null;
  maxPrice: number | null;
}

export const DEFAULT_FILTERS: CarFilters = { fuel: [], transmission: null, minSeats: null, maxPrice: null };

export type CarLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface Coords {
  lat: number;
  lng: number;
}

interface CarState {
  cars: Car[];
  status: CarLoadStatus;
  error: string | null;
  query: string;
  filters: CarFilters;
  sort: CarSort;
  selectedCarId: string | null;
  /** Where the user is (null = server default origin, Israels Plads). */
  coords: Coords | null;
  /** Fetches with the current query, filters, sort and location. Older responses never overwrite newer ones. */
  load: (coords?: Coords | null) => Promise<void>;
  setQuery: (query: string) => void;
  setFilters: (patch: Partial<CarFilters>) => void;
  resetFilters: () => void;
  setSort: (sort: CarSort) => void;
  selectCar: (id: string | null) => void;
  setCoords: (coords: Coords | null) => void;
}

/** Number of narrowing filters in use (sort is not a filter). */
export const activeFilterCount = (f: CarFilters): number =>
  (f.fuel.length > 0 ? 1 : 0) +
  (f.transmission ? 1 : 0) +
  (f.minSeats !== null ? 1 : 0) +
  (f.maxPrice !== null ? 1 : 0);

let latestRequest = 0;

const toParams = (state: CarState, coords: Coords | null): ListCarsParams => {
  const params: ListCarsParams = { sort: state.sort };
  const q = state.query.trim();
  if (q) params.q = q;
  if (state.filters.fuel.length > 0) params.fuel = state.filters.fuel;
  if (state.filters.transmission) params.transmission = state.filters.transmission;
  if (state.filters.minSeats !== null) params.minSeats = state.filters.minSeats;
  if (state.filters.maxPrice !== null) params.maxPrice = state.filters.maxPrice;
  if (coords) {
    params.lat = coords.lat;
    params.lng = coords.lng;
  }
  return params;
};

export const useCarStore = create<CarState>()((set, get) => ({
  cars: [],
  status: 'idle',
  error: null,
  query: '',
  filters: DEFAULT_FILTERS,
  sort: 'distance',
  selectedCarId: null,
  coords: null,

  load: async (coords) => {
    if (coords !== undefined) set({ coords });
    const requestId = ++latestRequest;
    const state = get();
    set({ status: 'loading', error: null });
    try {
      const cars = await api.listCars(toParams(state, coords !== undefined ? coords : state.coords));
      if (requestId !== latestRequest) return;
      const selected = get().selectedCarId;
      set({
        cars,
        status: 'ready',
        error: null,
        selectedCarId: selected && cars.some((c) => c.id === selected) ? selected : null,
      });
    } catch (e) {
      if (requestId !== latestRequest) return;
      set({ status: 'error', error: e instanceof Error ? e.message : 'Could not load cars' });
    }
  },

  setQuery: (query) => set({ query }),
  setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
  resetFilters: () => set({ filters: DEFAULT_FILTERS, sort: 'distance' }),
  setSort: (sort) => set({ sort }),
  selectCar: (id) => set({ selectedCarId: id }),
  setCoords: (coords) => set({ coords }),
}));
