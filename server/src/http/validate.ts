import { z } from 'zod';
import { AppError, notFound } from '../errors';

/** Parses with a zod schema; failures become VALIDATION_ERROR with per-field messages. */
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) fields[key] = 'Unknown field';
      continue;
    }
    const key = issue.path.join('.') || '_';
    fields[key] ??= issue.message;
  }
  throw new AppError('VALIDATION_ERROR', 'Invalid request', fields);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Path ids: anything that is not a uuid cannot exist, so it is a 404 (never a 500). */
export function idParam(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value)) throw notFound();
  return value.toLowerCase();
}

export const uuidString = z.string().regex(UUID, 'Must be a valid id');
export const isoDate = z.iso.datetime({ offset: true }).transform((s) => new Date(s));
