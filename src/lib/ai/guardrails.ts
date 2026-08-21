import type { ChatMessage, ImageAttachment } from "./types";

const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_MESSAGES = 40;
const MAX_ATTACHMENTS_PER_MESSAGE = 4;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB, before base64 overhead
const MAX_IMAGE_BASE64_LENGTH = Math.ceil((MAX_IMAGE_BYTES * 4) / 3);
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

type ValidationResult =
  | { ok: true; messages: ChatMessage[] }
  | { ok: false; error: string };

function validateAttachments(
  raw: unknown,
): { ok: true; attachments: ImageAttachment[] } | { ok: false; error: string } {
  if (raw === undefined) return { ok: true, attachments: [] };
  if (!Array.isArray(raw)) {
    return { ok: false, error: "attachments must be an array" };
  }
  if (raw.length > MAX_ATTACHMENTS_PER_MESSAGE) {
    return {
      ok: false,
      error: `A message may include at most ${MAX_ATTACHMENTS_PER_MESSAGE} attachments`,
    };
  }

  const attachments: ImageAttachment[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) {
      return { ok: false, error: "Each attachment must be an object" };
    }
    const { type, mimeType, data } = item as Record<string, unknown>;
    if (type !== "image") {
      return { ok: false, error: "Only image attachments are supported" };
    }
    if (typeof mimeType !== "string" || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      return {
        ok: false,
        error: "Image must be png, jpeg, webp, or gif",
      };
    }
    if (typeof data !== "string" || !data) {
      return { ok: false, error: "Attachment data must be a base64 string" };
    }
    if (data.length > MAX_IMAGE_BASE64_LENGTH) {
      return { ok: false, error: "Image exceeds the 5MB size limit" };
    }
    attachments.push({ type: "image", mimeType, data });
  }
  return { ok: true, attachments };
}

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
    const { role, content, attachments } = raw as {
      role?: unknown;
      content?: unknown;
      attachments?: unknown;
    };
    if (role !== "user" && role !== "assistant") {
      return { ok: false, error: "role must be 'user' or 'assistant'" };
    }
    if (typeof content !== "string") {
      return { ok: false, error: "content must be a string" };
    }

    const attachmentResult = validateAttachments(attachments);
    if (!attachmentResult.ok) return attachmentResult;

    const trimmed = content.trim();
    if (!trimmed && attachmentResult.attachments.length === 0) {
      return { ok: false, error: "Message content cannot be empty" };
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      return {
        ok: false,
        error: `Message exceeds ${MAX_MESSAGE_LENGTH} characters`,
      };
    }
    parsed.push({
      role,
      content: trimmed,
      ...(attachmentResult.attachments.length
        ? { attachments: attachmentResult.attachments }
        : {}),
    });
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
