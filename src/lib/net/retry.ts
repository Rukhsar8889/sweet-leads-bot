export type RetryOptions = {
  attempts?: number;
  baseDelayMs?: number;
};

/** Sequential retry with exponential backoff (default 500ms, 1s, 2s). Shared
 * by every outbound HTTP call in this app (Sheets, Serper, Resend,
 * WhatsApp) instead of each caller reimplementing its own backoff loop. */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options?: RetryOptions,
): Promise<T> {
  const attempts = options?.attempts ?? 3;
  const baseDelayMs = options?.baseDelayMs ?? 500;

  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < attempts - 1) {
        const delayMs = baseDelayMs * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  throw lastError;
}
