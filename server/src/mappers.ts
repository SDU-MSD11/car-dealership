import { distanceMeters, walkMinutes, type LatLng } from './lib/geo';

export interface ZoneDto {
  id: string;
  name: string;
  place: string;
  latitude: number;
  longitude: number;
}

export interface CarDto {
  id: string;
  maker: string;
  model: string;
  plate: string;
  pricePerDay: number;
  seats: number;
  fuel: string;
  transmission: string;
  largeBags: number;
  size: string;
  illustration: string;
  description: string;
  latitude: number;
  longitude: number;
  zone: ZoneDto;
  distanceMeters: number;
  walkMinutes: number;
}

/** SQL column list for a zone under an alias, with a prefix so several zones can be joined. */
export const zoneCols = (alias: string, prefix: string): string =>
  `${alias}.id AS ${prefix}_id, ${alias}.name AS ${prefix}_name, ${alias}.place AS ${prefix}_place, ` +
  `${alias}.latitude AS ${prefix}_lat, ${alias}.longitude AS ${prefix}_lng`;

/** SQL column list for a car (alias `c`) plus its current zone (alias `z`). */
export const CAR_COLS =
  'c.id AS car_id, c.maker AS car_maker, c.model AS car_model, c.plate AS car_plate, ' +
  'c.price_per_day AS car_price_per_day, c.seats AS car_seats, c.fuel AS car_fuel, ' +
  'c.transmission AS car_transmission, c.large_bags AS car_large_bags, c.size AS car_size, ' +
  'c.illustration AS car_illustration, c.description AS car_description, ' +
  'c.latitude AS car_lat, c.longitude AS car_lng, ' +
  zoneCols('z', 'zone');

export type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export function zoneFrom(row: Row, prefix: string): ZoneDto {
  return {
    id: row[`${prefix}_id`],
    name: row[`${prefix}_name`],
    place: row[`${prefix}_place`],
    latitude: row[`${prefix}_lat`],
    longitude: row[`${prefix}_lng`],
  };
}

export function carFrom(row: Row, origin: LatLng): CarDto {
  const meters = Math.round(distanceMeters(origin, { lat: row.car_lat, lng: row.car_lng }));
  return {
    id: row.car_id,
    maker: row.car_maker,
    model: row.car_model,
    plate: row.car_plate,
    pricePerDay: row.car_price_per_day,
    seats: row.car_seats,
    fuel: row.car_fuel,
    transmission: row.car_transmission,
    largeBags: row.car_large_bags,
    size: row.car_size,
    illustration: row.car_illustration,
    description: row.car_description,
    latitude: row.car_lat,
    longitude: row.car_lng,
    zone: zoneFrom(row, 'zone'),
    distanceMeters: meters,
    walkMinutes: walkMinutes(meters),
  };
}

export const userDto = (r: Row) => ({
  id: r.id as string,
  name: r.name as string,
  email: r.email as string,
  phone: (r.phone ?? null) as string | null,
  licenceValidUntil: (r.licence_valid_until ?? null) as number | null,
  points: r.points as number,
});

export const cardDto = (r: Row) => ({
  id: r.id as string,
  brand: r.brand as string,
  last4: r.last4 as string,
  expMonth: r.exp_month as number,
  expYear: r.exp_year as number,
  isDefault: r.is_default as boolean,
});

export const settingsDto = (r: Row) => ({
  returnReminders: r.return_reminders as boolean,
  offers: r.offers as boolean,
  textSize: r.text_size as string,
  highContrast: r.high_contrast as boolean,
  language: r.language as string,
});

export const rewardDto = (r: Row) => ({
  id: r.id as string,
  kind: r.kind as string,
  title: r.title as string,
  subtitle: r.subtitle as string,
  cost: r.cost as number,
  illustration: r.illustration as string,
});
