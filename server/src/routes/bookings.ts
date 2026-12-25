import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { authenticate, requireUserId } from '../http/auth';
import { idParam, isoDate, parse, uuidString } from '../http/validate';
import * as bookings from '../services/bookings.service';

const quoteSchema = z.strictObject({ carId: uuidString, pickupAt: isoDate, returnAt: isoDate });
const bookSchema = z.strictObject({
  carId: uuidString,
  pickupAt: isoDate,
  returnAt: isoDate,
  dropoffZoneId: uuidString,
  cardId: uuidString,
});

export function bookingsRouter(ctx: AppContext): Router {
  const r = Router();
  r.use(authenticate(ctx));

  r.post('/quote', async (req, res) => {
    res.json({ quote: await bookings.quote(ctx, requireUserId(req), parse(quoteSchema, req.body)) });
  });

  r.post('/', async (req, res) => {
    const booking = await bookings.createBooking(ctx, requireUserId(req), parse(bookSchema, req.body));
    res.status(201).json({ booking });
  });

  r.get('/current', async (req, res) => {
    res.json({ booking: await bookings.currentBooking(ctx, requireUserId(req)) });
  });

  r.get('/:id', async (req, res) => {
    res.json({ booking: await bookings.getBooking(ctx, requireUserId(req), idParam(req.params.id)) });
  });

  r.post('/:id/return', async (req, res) => {
    res.json({ booking: await bookings.returnBooking(ctx, requireUserId(req), idParam(req.params.id)) });
  });

  return r;
}
