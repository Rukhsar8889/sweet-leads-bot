"use client";

import { useCallback, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/ai/types";

type ChatEvent =
  | { type: "provider"; provider: string }
  | { type: "text"; delta: string }
  | { type: "tool_call"; name: string; result: unknown }
  | { type: "error"; message: string }
  | { type: "done" };

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeProvider, setActiveProvider] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(
    async (userText: string, onComplete?: (fullReply: string) => void) => {
      const trimmed = userText.trim();
      if (!trimmed) return;

      const nextMessages: ChatMessage[] = [
        ...messages,
        { role: "user", content: trimmed },
      ];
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
          body: JSON.stringify({ messages: nextMessages }),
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
            const payload = JSON.parse(line.slice(5).trim()) as ChatEvent;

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
    [messages],
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
  }, []);

  return { messages, send, cancel, isStreaming, activeProvider, error };
}
