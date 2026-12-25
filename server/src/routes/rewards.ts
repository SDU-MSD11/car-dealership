import { Router } from 'express';
import type { AppContext } from '../context';
import { authenticate, requireUserId } from '../http/auth';
import { idParam } from '../http/validate';
import * as rewards from '../services/rewards.service';

export function rewardsRouter(ctx: AppContext): Router {
  const r = Router();
  r.use(authenticate(ctx));

  r.get('/', async (req, res) => {
    res.json(await rewards.listRewards(ctx, requireUserId(req)));
  });

  r.post('/:id/redeem', async (req, res) => {
    res.json(await rewards.redeemReward(ctx, requireUserId(req), idParam(req.params.id)));
  });

  return r;
}
