"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Fetches synthesized speech from /api/tts and plays it through a single
 * reused <audio> element. `onAudioElementReady` fires once, the moment
 * that element is created — the caller (AgentExperience) uses it to wire
 * the same element into Milestone 2's useAudioLevel().connectElement, so
 * the reactive mesh responds to the agent's own voice, not just the mic.
 */
export function useTextToSpeech(
  onAudioElementReady?: (element: HTMLAudioElement) => void,
) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getAudioElement = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.addEventListener("ended", () => setIsSpeaking(false));
      audioRef.current = audio;
      onAudioElementReady?.(audio);
    }
    return audioRef.current;
  }, [onAudioElementReady]);

  const speak = useCallback(
    async (text: string, voice?: string) => {
      setError(null);
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, voice }),
        });
        if (!res.ok) {
          throw new Error(`TTS request failed (${res.status})`);
        }

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = getAudioElement();
        audio.src = url;
        setIsSpeaking(true);
        await audio.play();
      } catch (err) {
        setIsSpeaking(false);
        setError(err instanceof Error ? err.message : "Speech playback failed.");
      }
    },
    [getAudioElement],
  );

  const stop = useCallback(() => {
    audioRef.current?.pause();
    setIsSpeaking(false);
  }, []);

  return { speak, stop, isSpeaking, error, audioElement: audioRef };
}
