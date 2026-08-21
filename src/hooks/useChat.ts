"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage, ImageAttachment } from "@/lib/ai/types";
import type { LocaleContext } from "@/lib/ai/system-prompt";

type ChatEvent =
  | { type: "provider"; provider: string }
  | { type: "text"; delta: string }
  | { type: "tool_call"; name: string; result: unknown }
  | { type: "error"; message: string }
  | { type: "done" };

const SESSIONS_KEY = "sweet-leads-bot:chat-sessions";
const ACTIVE_SESSION_KEY = "sweet-leads-bot:active-session";

export type ChatSession = {
  id: string;
  title: string;
  updatedAt: number;
};

type StoredSession = ChatSession & { messages: ChatMessage[] };

function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;
  const { role, content } = value as Record<string, unknown>;
  return (
    (role === "user" || role === "assistant") && typeof content === "string"
  );
}

function newSessionId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function titleFromMessages(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user")?.content.trim();
  if (!firstUser) return "New conversation";
  return firstUser.length > 48 ? `${firstUser.slice(0, 48)}…` : firstUser;
}

function loadSessions(): Record<string, StoredSession> {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, StoredSession> = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      const { title, updatedAt, messages } = (value ?? {}) as Record<string, unknown>;
      if (
        typeof title === "string" &&
        typeof updatedAt === "number" &&
        Array.isArray(messages) &&
        messages.every(isChatMessage)
      ) {
        out[id] = { id, title, updatedAt, messages };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function toSessionList(stored: Record<string, StoredSession>): ChatSession[] {
  return Object.values(stored)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
}

/** Persists conversations (keyed by session) across reloads, so returning
 * visitors — and a page refresh mid-conversation — don't lose history, and
 * can browse/resume past sessions from the sidebar. */
export function useChat(locale?: LocaleContext | null) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeProvider, setActiveProvider] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Resolved after mount, not in the initializer, so server and first
  // client render match (avoids a hydration mismatch) — history then
  // appears in a follow-up render. localStorage doesn't exist during SSR.
  useEffect(() => {
    const stored = loadSessions();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSessions(toSessionList(stored));

    const activeId = localStorage.getItem(ACTIVE_SESSION_KEY);
    const active = activeId ? stored[activeId] : undefined;
    if (active) {
      setSessionId(active.id);
      setMessages(active.messages);
    } else {
      setSessionId(newSessionId());
    }
  }, []);

  useEffect(() => {
    if (!sessionId || messages.length === 0) return;
    // Attachments are dropped before persisting — base64 images can easily
    // blow past localStorage's ~5-10MB quota after a few uploads, and the
    // model only ever needs them for the turn they were sent in.
    const forStorage = messages.map(({ role, content }) => ({ role, content }));
    const stored = loadSessions();
    stored[sessionId] = {
      id: sessionId,
      title: titleFromMessages(messages),
      updatedAt: Date.now(),
      messages: forStorage,
    };
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(stored));
    localStorage.setItem(ACTIVE_SESSION_KEY, sessionId);
    // Mirrors the session list back into state after the localStorage write above.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSessions(toSessionList(stored));
  }, [messages, sessionId]);

  const send = useCallback(
    async (
      userText: string,
      attachments?: ImageAttachment[],
      onComplete?: (fullReply: string) => void,
    ) => {
      const trimmed = userText.trim();
      if (!trimmed && !attachments?.length) return;

      const userMessage: ChatMessage = {
        role: "user",
        content: trimmed,
        ...(attachments?.length ? { attachments } : {}),
      };
      const nextMessages: ChatMessage[] = [...messages, userMessage];
      setMessages([...nextMessages, { role: "assistant", content: "" }]);
      setIsStreaming(true);
      setError(null);

      const controller = new AbortController();
      abortRef.current = controller;
      let fullReply = "";

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: nextMessages, sessionId, locale }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`Chat request failed (${res.status})`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const raw of events) {
            const line = raw.trim();
            if (!line.startsWith("data:")) continue;

            let payload: ChatEvent;
            try {
              payload = JSON.parse(line.slice(5).trim()) as ChatEvent;
            } catch {
              // A single truncated/malformed SSE chunk (e.g. the dev server
              // hot-reloading mid-response) shouldn't surface a raw parse
              // exception to the visitor — skip just that chunk and keep
              // reading; the stream usually recovers on its own.
              continue;
            }

            if (payload.type === "provider") {
              setActiveProvider(payload.provider);
            } else if (payload.type === "text") {
              fullReply += payload.delta;
              const replyText = fullReply;
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = { role: "assistant", content: replyText };
                return copy;
              });
            } else if (payload.type === "error") {
              setError(payload.message);
            }
          }
        }

        onComplete?.(fullReply);
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        setIsStreaming(false);
      }
    },
    [messages, sessionId, locale],
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
  }, []);

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setError(null);
    setMessages([]);
    const id = newSessionId();
    setSessionId(id);
    localStorage.setItem(ACTIVE_SESSION_KEY, id);
  }, []);

  const switchSession = useCallback((id: string) => {
    if (id === sessionId) return;
    const stored = loadSessions();
    const target = stored[id];
    if (!target) return;
    abortRef.current?.abort();
    setIsStreaming(false);
    setError(null);
    setSessionId(id);
    setMessages(target.messages);
    localStorage.setItem(ACTIVE_SESSION_KEY, id);
  }, [sessionId]);

  return {
    messages,
    send,
    cancel,
    isStreaming,
    activeProvider,
    error,
    sessionId,
    sessions,
    newChat,
    switchSession,
  };
}
