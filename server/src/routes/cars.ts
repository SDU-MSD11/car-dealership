import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { AppError } from '../errors';
import { idParam, parse } from '../http/validate';
import { DEFAULT_ORIGIN, type LatLng } from '../lib/geo';
import * as cars from '../services/cars.service';

const num = (min: number, max: number) =>
  z
    .string()
    .regex(/^-?\d+(\.\d+)?$/, 'Must be a number')
    .transform(Number)
    .pipe(z.number().min(min).max(max));
const int = (min: number, max: number) =>
  z
    .string()
    .regex(/^\d+$/, 'Must be a whole number')
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));

const originShape = { lat: num(-90, 90).optional(), lng: num(-180, 180).optional() };

const listSchema = z.strictObject({
  ...originShape,
  q: z.string().trim().max(100).optional(),
  fuel: z
    .string()
    .max(60)
    .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))
    .pipe(z.array(z.enum(['petrol', 'diesel', 'electric', 'hybrid'])).max(4))
    .optional(),
  transmission: z.enum(['Manual', 'Automatic']).optional(),
  minSeats: int(1, 9).optional(),
  maxPrice: int(1, 100000).optional(),
  sort: z.enum(['distance', 'price', 'seats']).default('distance'),
});
const detailSchema = z.strictObject(originShape);

function origin(q: { lat?: number | undefined; lng?: number | undefined }): LatLng {
  if ((q.lat === undefined) !== (q.lng === undefined)) {
    throw new AppError('VALIDATION_ERROR', 'Invalid request', { [q.lat === undefined ? 'lat' : 'lng']: 'lat and lng must be given together' });
  }
  return q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : DEFAULT_ORIGIN;
}

export function carsRouter(ctx: AppContext): Router {
  const r = Router();

  r.get('/', async (req, res) => {
    const { lat, lng, ...filters } = parse(listSchema, req.query);
    res.json({ cars: await cars.listCars(ctx.pool, filters, origin({ lat, lng })) });
  });

  r.get('/:id', async (req, res) => {
    const id = idParam(req.params.id);
    res.json({ car: await cars.getCar(ctx.pool, id, origin(parse(detailSchema, req.query))) });
  });

  return r;
}

export function zonesRouter(ctx: AppContext): Router {
  const r = Router();
  r.get('/', async (_req, res) => {
    res.json({ zones: await cars.listZones(ctx.pool) });
  });
  return r;
}
