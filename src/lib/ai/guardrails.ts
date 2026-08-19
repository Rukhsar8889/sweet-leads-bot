import type { ChatMessage } from "./types";

const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_MESSAGES = 40;

type ValidationResult =
  | { ok: true; messages: ChatMessage[] }
  | { ok: false; error: string };

export function validateChatRequest(body: unknown): ValidationResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Invalid request body" };
  }

  const { messages } = body as { messages?: unknown };
  if (!Array.isArray(messages) || messages.length === 0) {
    return { ok: false, error: "messages must be a non-empty array" };
  }
  if (messages.length > MAX_HISTORY_MESSAGES) {
    return {
      ok: false,
      error: `Too much conversation history (max ${MAX_HISTORY_MESSAGES} messages)`,
    };
  }

  const parsed: ChatMessage[] = [];
  for (const raw of messages) {
    if (typeof raw !== "object" || raw === null) {
      return { ok: false, error: "Each message must be an object" };
    }
    const { role, content } = raw as { role?: unknown; content?: unknown };
    if (role !== "user" && role !== "assistant") {
      return { ok: false, error: "role must be 'user' or 'assistant'" };
    }
    if (typeof content !== "string") {
      return { ok: false, error: "content must be a string" };
    }
    const trimmed = content.trim();
    if (!trimmed) {
      return { ok: false, error: "Message content cannot be empty" };
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      return {
        ok: false,
        error: `Message exceeds ${MAX_MESSAGE_LENGTH} characters`,
      };
    }
    parsed.push({ role, content: trimmed });
  }

  if (parsed[parsed.length - 1].role !== "user") {
    return { ok: false, error: "The last message must be from the user" };
  }

  return { ok: true, messages: parsed };
}

const RATE_WINDOW_MS = 5 * 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;
const requestLog = new Map<string, number[]>();

/**
 * In-memory sliding-window limiter, keyed by caller (IP). Fine for local
 * dev and a single long-lived instance. On serverless (Vercel) each
 * instance has its own memory, so this does NOT enforce a limit shared
 * across instances/regions — before relying on this in production, swap
 * it for a shared store (Upstash Redis, etc.), part of Milestone 5's
 * deployment hardening, not this milestone's scope.
 */
export function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_WINDOW_MS;
  const timestamps = (requestLog.get(key) ?? []).filter(
    (t) => t > windowStart,
  );

  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    requestLog.set(key, timestamps);
    return false;
  }

  timestamps.push(now);
  requestLog.set(key, timestamps);
  return true;
}
