/**
 * Minimal logger. Never pass tokens, passwords, card data or request bodies to it.
 */
let silent = false;
export const setSilent = (v: boolean) => {
  silent = v;
};

export const logger = {
  info: (msg: string) => {
    if (!silent) console.info(msg);
  },
  error: (msg: string, err?: unknown) => {
    if (silent) return;
    // Only name, code and message: no request data and no SQL parameters.
    const e = err as { name?: string; message?: string; code?: string } | undefined;
    console.error(msg, e ? `${e.name ?? 'Error'}${e.code ? ` [${e.code}]` : ''}: ${e.message ?? ''}` : '');
  },
};

/**
 * The single allowed exception to "never log secrets": there is no mail provider, so when NODE_ENV is
 * exactly 'development' (or 'test') the password reset code is written to the server log. Anything else,
 * including an unexpected value, logs nothing.
 */
export function logDevResetCode(nodeEnv: string | undefined, email: string, code: string): void {
  if (nodeEnv !== 'development' && nodeEnv !== 'test') return;
  console.info(`[dev] password reset code for ${email}: ${code}`);
}
