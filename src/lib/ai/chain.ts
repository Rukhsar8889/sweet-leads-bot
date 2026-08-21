import type { AiProvider, ProviderId } from "./types";
import { geminiProvider } from "./providers/gemini";
import { claudeProvider } from "./providers/claude";
import { openaiProvider } from "./providers/openai";
import { deepseekProvider } from "./providers/deepseek";

const REGISTRY: Record<ProviderId, AiProvider> = {
  gemini: geminiProvider,
  claude: claudeProvider,
  openai: openaiProvider,
  deepseek: deepseekProvider,
};

// TEMPORARY: Gemini first — it's the only funded provider right now, so
// putting it last was costing every request 3 failed network round-trips
// (Claude/OpenAI/DeepSeek billing rejections) before reaching a working
// one. Move back to ["claude", "openai", "deepseek", "gemini"] once any of
// those three are funded — they carry no forced-thinking latency tax and
// should outperform Gemini once they actually respond instead of erroring.
const DEFAULT_ORDER: ProviderId[] = ["gemini", "claude", "openai", "deepseek"];

type ChainOptions = {
  /** Filters the order down to vision-capable providers only — DeepSeek's
   * chat model doesn't support image input, so it's skipped entirely for
   * any turn carrying an attachment rather than silently dropping the
   * image or erroring. */
  requireVision?: boolean;
};

function providerOrder(options?: ChainOptions): ProviderId[] {
  const configured = process.env.AI_PROVIDER_ORDER;
  const ids = configured
    ? (configured.split(",").map((s) => s.trim()) as ProviderId[])
    : DEFAULT_ORDER;
  const known = ids.filter((id) => id in REGISTRY);
  const base = known.length > 0 ? known : DEFAULT_ORDER;
  return options?.requireVision
    ? base.filter((id) => REGISTRY[id].supportsVision)
    : base;
}

export type ChainAttemptError = { provider: ProviderId; error: unknown };

export class AllProvidersFailedError extends Error {
  attempts: ChainAttemptError[];
  constructor(attempts: ChainAttemptError[]) {
    super("All AI providers in the fallback chain failed");
    this.name = "AllProvidersFailedError";
    this.attempts = attempts;
  }
}

// Gemini 3.x's mandatory "thinking" pass can comfortably exceed 12s once
// tool definitions and a full system prompt are attached — 12s was cutting
// it off mid-request.
const TIMEOUT_MS = 25_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timed out after ${ms}ms`)),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Runs `fn` against providers in order (env `AI_PROVIDER_ORDER`, default
 * gemini -> claude -> openai), returning the first success. A provider
 * missing its API key fails immediately and falls through, same as a
 * network error or timeout. */
export async function runChain<T>(
  fn: (provider: AiProvider) => Promise<T>,
  options?: ChainOptions,
): Promise<{ result: T; provider: ProviderId }> {
  const attempts: ChainAttemptError[] = [];
  for (const id of providerOrder(options)) {
    try {
      const result = await withTimeout(fn(REGISTRY[id]), TIMEOUT_MS);
      return { result, provider: id };
    } catch (error) {
      attempts.push({ provider: id, error });
    }
  }
  throw new AllProvidersFailedError(attempts);
}

/**
 * Streaming variant: falls back only if a provider fails BEFORE producing
 * its first chunk. Once a provider has started streaming to the client
 * we're committed to it — switching providers mid-stream would duplicate
 * or garble output the client already received.
 */
export async function runStreamChain(
  fn: (provider: AiProvider) => AsyncGenerator<string>,
  options?: ChainOptions,
): Promise<{ stream: AsyncGenerator<string>; provider: ProviderId }> {
  const attempts: ChainAttemptError[] = [];
  for (const id of providerOrder(options)) {
    const generator = fn(REGISTRY[id]);
    try {
      const first = await withTimeout(generator.next(), TIMEOUT_MS);
      if (first.done) {
        return { stream: emptyGenerator(), provider: id };
      }
      return { stream: prepend(first.value, generator), provider: id };
    } catch (error) {
      attempts.push({ provider: id, error });
    }
  }
  throw new AllProvidersFailedError(attempts);
}

async function* prepend(first: string, rest: AsyncGenerator<string>) {
  yield first;
  yield* rest;
}

async function* emptyGenerator(): AsyncGenerator<string> {}
