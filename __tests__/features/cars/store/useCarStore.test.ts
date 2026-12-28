import { CARS } from '../../../../__mocks__/carFixtures';
import { DEFAULT_FILTERS, activeFilterCount, useCarStore } from '@/features/cars';
import { api } from '@/utils/api';

let listCars: jest.SpyInstance;

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('useCarStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    listCars = jest.spyOn(api, 'listCars');
    useCarStore.setState({
      cars: [],
      status: 'idle',
      error: null,
      query: '',
      filters: DEFAULT_FILTERS,
      sort: 'distance',
      selectedCarId: null,
      coords: null,
    });
  });

  it('starts empty and idle', () => {
    expect(useCarStore.getState().cars).toEqual([]);
    expect(useCarStore.getState().status).toBe('idle');
  });

  it('loads cars from the API with sort only by default', async () => {
    listCars.mockResolvedValue(CARS);

    await useCarStore.getState().load();

    expect(listCars).toHaveBeenCalledWith({ sort: 'distance' });
    expect(useCarStore.getState().cars).toEqual(CARS);
    expect(useCarStore.getState().status).toBe('ready');
  });

  it('sends query, filters and the user location', async () => {
    listCars.mockResolvedValue([]);
    const s = useCarStore.getState();
    s.setQuery('  kia ');
    s.setFilters({ fuel: ['electric', 'hybrid'], transmission: 'Automatic', minSeats: 5, maxPrice: 500 });
    s.setSort('price');

    await s.load({ lat: 55.7, lng: 12.6 });

    expect(listCars).toHaveBeenCalledWith({
      sort: 'price',
      q: 'kia',
      fuel: ['electric', 'hybrid'],
      transmission: 'Automatic',
      minSeats: 5,
      maxPrice: 500,
      lat: 55.7,
      lng: 12.6,
    });
    expect(useCarStore.getState().coords).toEqual({ lat: 55.7, lng: 12.6 });
  });

  it('reuses the stored coordinates and can clear them', async () => {
    listCars.mockResolvedValue([]);
    await useCarStore.getState().load({ lat: 1, lng: 2 });
    await useCarStore.getState().load();
    expect(listCars).toHaveBeenLastCalledWith({ sort: 'distance', lat: 1, lng: 2 });

    await useCarStore.getState().load(null);
    expect(listCars).toHaveBeenLastCalledWith({ sort: 'distance' });
    expect(useCarStore.getState().coords).toBeNull();
  });

  it('ignores an older response that arrives after a newer one', async () => {
    const slow = deferred<typeof CARS>();
    const fast = deferred<typeof CARS>();
    listCars.mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise);

    const first = useCarStore.getState().load();
    const second = useCarStore.getState().load();
    fast.resolve([CARS[2]]);
    await second;
    slow.resolve(CARS);
    await first;

    expect(useCarStore.getState().cars).toEqual([CARS[2]]);
    expect(useCarStore.getState().status).toBe('ready');
  });

  it('ignores an older failure after a newer success', async () => {
    const slow = deferred<typeof CARS>();
    listCars.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(CARS);

    const first = useCarStore.getState().load();
    await useCarStore.getState().load();
    slow.reject(new Error('late'));
    await first;

    expect(useCarStore.getState().status).toBe('ready');
    expect(useCarStore.getState().error).toBeNull();
  });

  it('reports an error and keeps the old cars', async () => {
    listCars.mockResolvedValueOnce(CARS).mockRejectedValueOnce(new Error('offline'));
    await useCarStore.getState().load();

    await useCarStore.getState().load();

    expect(useCarStore.getState().status).toBe('error');
    expect(useCarStore.getState().error).toBe('offline');
    expect(useCarStore.getState().cars).toEqual(CARS);
  });

  it('drops a selection that is no longer in the results', async () => {
    useCarStore.getState().selectCar('c1');
    listCars.mockResolvedValue([CARS[1]]);

    await useCarStore.getState().load();

    expect(useCarStore.getState().selectedCarId).toBeNull();
  });

  it('keeps a selection that is still listed', async () => {
    useCarStore.getState().selectCar('c2');
    listCars.mockResolvedValue(CARS);

    await useCarStore.getState().load();

    expect(useCarStore.getState().selectedCarId).toBe('c2');
  });

  it('counts only narrowing filters and resets them with the sort', () => {
    expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0);
    expect(activeFilterCount({ fuel: ['petrol'], transmission: 'Manual', minSeats: 4, maxPrice: 400 })).toBe(4);

    useCarStore.getState().setFilters({ fuel: ['petrol'] });
    useCarStore.getState().setSort('seats');
    useCarStore.getState().resetFilters();

    expect(useCarStore.getState().filters).toEqual(DEFAULT_FILTERS);
    expect(useCarStore.getState().sort).toBe('distance');
  });
});
