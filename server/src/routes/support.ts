import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { authenticate } from '../http/auth';
import { parse } from '../http/validate';
import { createSupportMessage } from '../services/support.service';

const schema = z.strictObject({
  message: z.string().trim().min(1, 'Required').max(2000),
  name: z.string().trim().min(1, 'Required').max(100),
  email: z.string().trim().max(254).pipe(z.email()),
  bookingNumber: z
    .string()
    .regex(/^RK-\d{4,10}$/, 'Looks like RK-20418')
    .optional(),
});

export function supportRouter(ctx: AppContext, limiter: RequestHandler): Router {
  const r = Router();
  r.post('/messages', limiter, authenticate(ctx, true), async (req, res) => {
    const result = await createSupportMessage(ctx, req.userId, parse(schema, req.body));
    res.status(201).json(result);
  });
  return r;
}
