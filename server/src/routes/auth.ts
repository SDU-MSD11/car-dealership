import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { authenticate } from '../http/auth';
import type { Limiters } from '../http/rateLimit';
import { parse } from '../http/validate';
import * as auth from '../services/auth.service';

const email = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email())
  .transform((e) => e.toLowerCase());
const newPassword = z.string().min(8, 'Use at least 8 characters').max(200);

const registerSchema = z.strictObject({
  name: z.string().trim().min(1, 'Required').max(100),
  email,
  password: newPassword,
});
const loginSchema = z.strictObject({ email, password: z.string().min(1).max(200) });
const forgotSchema = z.strictObject({ email });
const resetSchema = z.strictObject({
  email,
  code: z.string().regex(/^\d{6}$/, 'Must be 6 digits'),
  password: newPassword,
});

export function authRouter(ctx: AppContext, limiters: Limiters): Router {
  const r = Router();

  r.post('/register', limiters.register, async (req, res) => {
    const result = await auth.register(ctx, parse(registerSchema, req.body));
    res.status(201).json(result);
  });

  r.post('/login', limiters.login, async (req, res) => {
    res.json(await auth.login(ctx, parse(loginSchema, req.body)));
  });

  r.post('/logout', authenticate(ctx), async (req, res) => {
    await auth.logout(ctx, req.tokenHash!);
    res.status(204).end();
  });

  r.post('/forgot-password', limiters.forgot, async (req, res) => {
    const { email: e } = parse(forgotSchema, req.body);
    await auth.forgotPassword(ctx, e);
    res.status(202).json({ ok: true });
  });

  r.post('/reset-password', limiters.reset, async (req, res) => {
    await auth.resetPassword(ctx, parse(resetSchema, req.body));
    res.status(204).end();
  });

  return r;
}
