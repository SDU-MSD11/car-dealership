import type { AppContext } from '../context';
import { one } from '../db/pool';

export async function createSupportMessage(
  ctx: AppContext,
  userId: string | undefined,
  input: { message: string; name: string; email: string; bookingNumber?: string },
): Promise<{ id: string }> {
  const row = await one<{ id: string }>(
    ctx.pool,
    `INSERT INTO support_messages (user_id, name, email, booking_number, message)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [userId ?? null, input.name.trim(), input.email, input.bookingNumber ?? null, input.message.trim()],
  );
  return { id: row!.id };
}
