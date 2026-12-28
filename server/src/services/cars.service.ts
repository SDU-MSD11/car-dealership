import type { Pool } from 'pg';
import { notFound } from '../errors';
import { DEFAULT_ORIGIN, type LatLng } from '../lib/geo';
import { CAR_COLS, carFrom, zoneFrom, zoneCols, type CarDto, type Row, type ZoneDto } from '../mappers';

export interface CarFilters {
  q?: string;
  fuel?: string[];
  transmission?: string;
  minSeats?: number;
  maxPrice?: number;
  sort: 'distance' | 'price' | 'seats';
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

const CAR_FROM = 'FROM cars c JOIN zones z ON z.id = c.zone_id';

export async function listCars(pool: Pool, filters: CarFilters, origin: LatLng = DEFAULT_ORIGIN): Promise<CarDto[]> {
  const where: string[] = [
    "NOT EXISTS (SELECT 1 FROM bookings b WHERE b.car_id = c.id AND b.status = 'active')",
  ];
  const params: unknown[] = [];
  const add = (value: unknown) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (filters.q) {
    const p = add(`%${escapeLike(filters.q.trim())}%`);
    where.push(
      `(c.maker ILIKE ${p} OR c.model ILIKE ${p} OR (c.maker || ' ' || c.model) ILIKE ${p} ` +
        `OR z.name ILIKE ${p} OR z.place ILIKE ${p})`,
    );
  }
  if (filters.fuel?.length) where.push(`c.fuel = ANY(${add(filters.fuel)}::text[])`);
  if (filters.transmission) where.push(`c.transmission = ${add(filters.transmission)}`);
  if (filters.minSeats !== undefined) where.push(`c.seats >= ${add(filters.minSeats)}`);
  if (filters.maxPrice !== undefined) where.push(`c.price_per_day <= ${add(filters.maxPrice)}`);

  const { rows } = await pool.query<Row>(
    `SELECT ${CAR_COLS} ${CAR_FROM} WHERE ${where.join(' AND ')}`,
    params,
  );
  const cars = rows.map((r) => carFrom(r, origin));
  const byDistance = (a: CarDto, b: CarDto) => a.distanceMeters - b.distanceMeters || a.id.localeCompare(b.id);
  const sorters = {
    distance: byDistance,
    price: (a: CarDto, b: CarDto) => a.pricePerDay - b.pricePerDay || byDistance(a, b),
    seats: (a: CarDto, b: CarDto) => b.seats - a.seats || byDistance(a, b),
  };
  return cars.sort(sorters[filters.sort]);
}

export async function getCar(pool: Pool, id: string, origin: LatLng = DEFAULT_ORIGIN): Promise<CarDto> {
  const { rows } = await pool.query<Row>(`SELECT ${CAR_COLS} ${CAR_FROM} WHERE c.id = $1`, [id]);
  const row = rows[0];
  if (!row) throw notFound('Car');
  return carFrom(row, origin);
}

export async function listZones(pool: Pool): Promise<ZoneDto[]> {
  const { rows } = await pool.query<Row>(`SELECT ${zoneCols('z', 'z')} FROM zones z ORDER BY z.name`);
  return rows.map((r) => zoneFrom(r, 'z'));
}
