"use client";

import { useCallback, useRef } from "react";

/**
 * Exposes a live audio amplitude reader backed by a Web Audio AnalyserNode.
 * Deliberately does NOT push levels into React state — the 3D scene reads
 * `getLevel()` once per rendered frame inside useFrame, so a mic/TTS stream
 * driving 60fps updates never triggers React re-renders.
 */
export function useAudioLevel() {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const sourceRef = useRef<
    MediaStreamAudioSourceNode | MediaElementAudioSourceNode | null
  >(null);

  const ensureContext = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
      const analyser = audioCtxRef.current.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      analyserRef.current = analyser;
      dataRef.current = new Uint8Array(
        new ArrayBuffer(analyser.frequencyBinCount),
      );
    }
    return audioCtxRef.current;
  }, []);

  const connectMic = useCallback(async () => {
    const ctx = ensureContext();
    if (!analyserRef.current) return;
    sourceRef.current?.disconnect();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = ctx.createMediaStreamSource(stream);
    source.connect(analyserRef.current);
    sourceRef.current = source;
  }, [ensureContext]);

  const connectElement = useCallback(
    (el: HTMLMediaElement) => {
      const ctx = ensureContext();
      if (!analyserRef.current) return;
      // Browsers can create an AudioContext in "suspended" state when it's
      // instantiated outside a direct user-gesture callback stack — which
      // this is, since it fires after the /api/tts fetch resolves, not
      // synchronously inside the click handler that triggered it.
      if (ctx.state === "suspended") void ctx.resume();
      sourceRef.current?.disconnect();
      const source = ctx.createMediaElementSource(el);
      source.connect(analyserRef.current);
      source.connect(ctx.destination);
      sourceRef.current = source;
    },
    [ensureContext],
  );

  /** Returns a smoothed 0..1 amplitude, or 0 if nothing is connected. */
  const getLevel = useCallback(() => {
    const analyser = analyserRef.current;
    const data = dataRef.current;
    if (!analyser || !data) return 0;
    analyser.getByteTimeDomainData(data);
    let sumSquares = 0;
    for (let i = 0; i < data.length; i++) {
      const centered = (data[i] - 128) / 128;
      sumSquares += centered * centered;
    }
    return Math.sqrt(sumSquares / data.length);
  }, []);

  return { connectMic, connectElement, getLevel };
}
