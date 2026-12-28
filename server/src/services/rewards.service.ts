import type { AppContext } from '../context';
import { one, withTransaction, type Db } from '../db/pool';
import { AppError, notFound } from '../errors';
import { rewardDto, type Row } from '../mappers';

async function available(db: Db, userId: string) {
  const { rows } = await db.query<Row>(
    `SELECT ur.id, r.kind, r.title
       FROM user_rewards ur JOIN rewards r ON r.id = ur.reward_id
      WHERE ur.user_id = $1 AND ur.consumed_at IS NULL
      ORDER BY ur.seq`,
    [userId],
  );
  return rows.map((r) => ({ id: r.id as string, kind: r.kind as string, title: r.title as string }));
}

export async function listRewards(ctx: AppContext, userId: string) {
  const user = await one<Row>(ctx.pool, 'SELECT points FROM users WHERE id = $1', [userId]);
  if (!user) throw new AppError('UNAUTHORIZED', 'Account no longer exists');
  const { rows } = await ctx.pool.query<Row>('SELECT * FROM rewards ORDER BY cost, kind');
  return { points: user.points as number, rewards: rows.map(rewardDto), available: await available(ctx.pool, userId) };
}

export async function redeemReward(ctx: AppContext, userId: string, rewardId: string) {
  const reward = await one<Row>(ctx.pool, 'SELECT id, cost FROM rewards WHERE id = $1', [rewardId]);
  if (!reward) throw notFound('Reward');
  return withTransaction(ctx.pool, async (db) => {
    // One atomic statement: the balance check and the deduction cannot be separated by another request.
    const updated = await one<Row>(
      db,
      'UPDATE users SET points = points - $2 WHERE id = $1 AND points >= $2 RETURNING points',
      [userId, reward.cost],
    );
    if (!updated) throw new AppError('NOT_ENOUGH_POINTS', 'Not enough points for this reward');
    await db.query('INSERT INTO user_rewards (user_id, reward_id, redeemed_at) VALUES ($1, $2, $3)', [
      userId,
      reward.id,
      ctx.now(),
    ]);
    return { points: updated.points as number, available: await available(db, userId) };
  });
}
