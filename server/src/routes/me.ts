import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { AppError } from '../errors';
import { authenticate, requireUserId } from '../http/auth';
import type { Limiters } from '../http/rateLimit';
import { idParam, parse } from '../http/validate';
import * as users from '../services/users.service';

const email = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email())
  .transform((e) => e.toLowerCase());

const profileSchema = z.strictObject({
  name: z.string().trim().min(1, 'Required').max(100).optional(),
  email: email.optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  licenceValidUntil: z.number().int().min(2000).max(2100).nullable().optional(),
  currentPassword: z.string().min(1).max(200).optional(),
});
const deleteSchema = z.strictObject({ password: z.string().min(1).max(200) });
const settingsSchema = z.strictObject({
  returnReminders: z.boolean().optional(),
  offers: z.boolean().optional(),
  textSize: z.enum(['normal', 'large', 'extraLarge']).optional(),
  highContrast: z.boolean().optional(),
  language: z.literal('en').optional(),
});
const cardSchema = z
  .strictObject({
    brand: z.enum(['Visa', 'Mastercard', 'Card']),
    last4: z.string().regex(/^\d{4}$/, 'Must be 4 digits'),
    expMonth: z.number().int().min(1).max(12),
    expYear: z.number().int().min(2000).max(2100),
  });
const cardPatchSchema = z.strictObject({ isDefault: z.literal(true) });

export function meRouter(ctx: AppContext, limiters: Limiters): Router {
  const r = Router();
  r.use(authenticate(ctx));

  r.get('/', async (req, res) => {
    res.json({ user: await users.getUser(ctx, requireUserId(req)) });
  });

  // Only attempts that change the email check a password, so only those are throttled.
  const throttleEmailChange: RequestHandler = (req, res, next) =>
    (req.body as { email?: unknown } | undefined)?.email === undefined ? next() : limiters.changeEmail(req, res, next);

  r.patch('/', throttleEmailChange, async (req, res) => {
    const patch = parse(profileSchema, req.body);
    res.json({ user: await users.updateUser(ctx, requireUserId(req), patch, req.tokenHash!) });
  });

  r.delete('/', limiters.deleteAccount, async (req, res) => {
    const { password } = parse(deleteSchema, req.body);
    await users.deleteUser(ctx, requireUserId(req), password);
    res.status(204).end();
  });

  r.get('/settings', async (req, res) => {
    res.json({ settings: await users.getSettings(ctx, requireUserId(req)) });
  });

  r.patch('/settings', async (req, res) => {
    const patch = parse(settingsSchema, req.body);
    res.json({ settings: await users.updateSettings(ctx, requireUserId(req), patch) });
  });

  r.get('/cards', async (req, res) => {
    res.json({ cards: await users.listCards(ctx, requireUserId(req)) });
  });

  r.post('/cards', async (req, res) => {
    const input = parse(cardSchema, req.body);
    const now = ctx.now();
    const expired =
      input.expYear < now.getUTCFullYear() ||
      (input.expYear === now.getUTCFullYear() && input.expMonth < now.getUTCMonth() + 1);
    if (expired) throw new AppError('VALIDATION_ERROR', 'Invalid request', { expYear: 'Card has expired' });
    res.status(201).json({ card: await users.addCard(ctx, requireUserId(req), input) });
  });

  r.patch('/cards/:id', async (req, res) => {
    const id = idParam(req.params.id);
    parse(cardPatchSchema, req.body);
    res.json({ card: await users.setDefaultCard(ctx, requireUserId(req), id) });
  });

  r.delete('/cards/:id', async (req, res) => {
    await users.deleteCard(ctx, requireUserId(req), idParam(req.params.id));
    res.status(204).end();
  });

  return r;
}
