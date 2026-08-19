"use client";

import { useEffect, useRef, useState } from "react";
import { useChat } from "@/hooks/useChat";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useTextToSpeech } from "@/hooks/useTextToSpeech";

type ChatDrawerProps = {
  connectMic: () => Promise<void>;
  onAudioElementReady: (element: HTMLAudioElement) => void;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ChatDrawer({
  connectMic,
  onAudioElementReady,
  isOpen,
  onOpenChange,
}: ChatDrawerProps) {
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const { messages, send, isStreaming, error: chatError } = useChat();
  const {
    transcript,
    interimTranscript,
    isListening,
    error: sttError,
    isSupported: sttSupported,
    start,
    stop,
    reset,
  } = useSpeechRecognition();
  const { speak, isSpeaking, error: ttsError } = useTextToSpeech(
    onAudioElementReady,
  );

  const errorMessage = chatError || sttError || ttsError;

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onOpenChange]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const handleSend = async (text: string) => {
    setInput("");
    reset();
    await send(text, (fullReply) => {
      if (fullReply.trim()) speak(fullReply);
    });
  };

  const handleMicToggle = async () => {
    if (isListening) {
      stop();
      if (transcript.trim()) handleSend(transcript);
    } else {
      await connectMic().catch(() => {
        /* mic-reactivity connection is a visual enhancement, not required
         * for STT itself — SpeechRecognition below handles its own
         * permission prompt independently. */
      });
      start();
    }
  };

  return (
    <>
      <button
        onClick={() => onOpenChange(!isOpen)}
        aria-expanded={isOpen}
        aria-controls="chat-drawer"
        className="fixed bottom-6 right-6 z-40 rounded-full bg-primary px-5 py-3 font-body text-sm font-medium text-on-primary shadow-lg transition-transform hover:scale-105 motion-reduce:transition-none"
      >
        {isOpen ? "Close chat" : "Talk to the agent"}
      </button>

      <div
        id="chat-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="AI sales agent chat"
        aria-hidden={!isOpen}
        className={`glass fixed bottom-24 right-6 z-40 flex w-[calc(100vw-3rem)] max-w-sm flex-col rounded-2xl p-5 transition-transform duration-300 motion-reduce:transition-none ${
          isOpen
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-4 opacity-0"
        }`}
        style={{ height: "min(28rem, 70vh)" }}
      >
        <h2 className="font-heading text-lg font-semibold text-foreground">
          AI Sales Agent
        </h2>

        <div
          aria-live="polite"
          className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1 font-body text-sm"
        >
          {messages.length === 0 && (
            <p className="text-muted-foreground">
              Ask me anything, or tap the mic and talk.
            </p>
          )}
          {messages.map((m, i) => (
            <p
              key={i}
              className={
                m.role === "user"
                  ? "text-right text-foreground"
                  : "text-muted-foreground"
              }
            >
              {m.content || (isStreaming && i === messages.length - 1 ? "…" : "")}
            </p>
          ))}
          <div ref={transcriptEndRef} />
        </div>

        {isListening && interimTranscript && (
          <p className="mt-2 font-body text-xs italic text-muted-foreground">
            &ldquo;{interimTranscript}&rdquo;
          </p>
        )}

        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim()) handleSend(input);
          }}
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a message…"
            aria-label="Message"
            className="flex-1 rounded-full border border-border bg-transparent px-4 py-2 font-body text-sm text-foreground outline-none focus:border-primary"
            disabled={isStreaming}
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            className="rounded-full bg-primary px-4 py-2 font-body text-sm font-medium text-on-primary transition-colors hover:opacity-90 disabled:opacity-50"
          >
            Send
          </button>
        </form>

        {sttSupported && (
          <button
            onClick={handleMicToggle}
            disabled={isStreaming}
            aria-pressed={isListening}
            className={`mt-2 self-start rounded-full border px-4 py-1.5 font-body text-xs transition-colors disabled:opacity-50 ${
              isListening
                ? "border-destructive text-destructive"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {isListening
              ? "Stop listening"
              : isSpeaking
                ? "Speaking…"
                : "Use voice"}
          </button>
        )}

        {errorMessage && (
          <p role="alert" className="mt-2 font-body text-xs text-destructive">
            {errorMessage}
          </p>
        )}
      </div>
    </>
  );
}
