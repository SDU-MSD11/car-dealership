import type { Car, Zone } from '@/utils/api/types';

export const ZONE_B: Zone = { id: 'z-b', name: 'Zone B', place: 'Israels Plads', latitude: 55.6831, longitude: 12.5716 };

export const makeCar = (over: Partial<Car> = {}): Car => ({
  id: 'c1',
  maker: 'Toyota',
  model: 'Yaris',
  plate: 'DK 42 817',
  pricePerDay: 349,
  seats: 5,
  fuel: 'petrol',
  transmission: 'Manual',
  largeBags: 2,
  size: 'medium',
  illustration: 'blue',
  description: 'Small and easy',
  latitude: 55.6831,
  longitude: 12.5716,
  zone: ZONE_B,
  distanceMeters: 240,
  walkMinutes: 3,
  ...over,
});

export const CARS: Car[] = [
  makeCar(),
  makeCar({ id: 'c2', maker: 'Kia', model: 'Niro', pricePerDay: 499, fuel: 'electric', transmission: 'Automatic', illustration: 'white', walkMinutes: 6, distanceMeters: 480 }),
  makeCar({ id: 'c3', maker: 'Fiat', model: '500', pricePerDay: 299, seats: 4, largeBags: 1, size: 'small', illustration: 'dark', walkMinutes: 8, distanceMeters: 640 }),
  makeCar({ id: 'c4', maker: 'Honda', model: 'Civic', pricePerDay: 389, walkMinutes: 10, distanceMeters: 800 }),
  makeCar({ id: 'c5', maker: 'BMW', model: 'i3', pricePerDay: 599, fuel: 'electric', transmission: 'Automatic', walkMinutes: 12, distanceMeters: 960 }),
  makeCar({ id: 'c6', maker: 'VW', model: 'Golf', pricePerDay: 369, walkMinutes: 14, distanceMeters: 1120 }),
];
