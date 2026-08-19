"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { HeroFallback } from "./HeroFallback";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

gsap.registerPlugin(ScrollTrigger);

// Code-split: on a very-low-power/no-WebGL device we never want to pay for
// downloading three.js/@react-three/fiber/drei at all, only for skipping
// the render.
const Scene = dynamic(() => import("./Scene").then((mod) => mod.Scene), {
  ssr: false,
});

function detectLowPower(): boolean {
  if (typeof navigator === "undefined") return false;
  const cores = navigator.hardwareConcurrency ?? 8;
  const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
  return cores <= 4 || isCoarsePointer;
}

/** cores <= 2 is the "don't even try WebGL" tier, not just the "simplify it" tier. */
function detectVeryLowPower(): boolean {
  if (typeof navigator === "undefined") return false;
  return (navigator.hardwareConcurrency ?? 8) <= 2;
}

function detectWebGLSupport(): boolean {
  if (typeof document === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    return !!(
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl")
    );
  } catch {
    return false;
  }
}

type Hero3DProps = {
  /** Shared with the chat drawer's mic input and TTS playback (see
   * AgentExperience) so the mesh reacts to both, not a private mic
   * connection of its own. */
  getAudioLevel: () => number;
};

export function Hero3D({ getAudioLevel }: Hero3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  // Lazy initializer, not an effect + setState: this component only ever
  // mounts client-side (loaded via next/dynamic with ssr:false), so reading
  // navigator/window here during the first render is safe and avoids an
  // extra render pass.
  const [lowPower] = useState(() => detectLowPower());
  const [useStaticFallback] = useState(
    () => !detectWebGLSupport() || detectVeryLowPower(),
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (reducedMotion) {
      gsap.set(el, { opacity: 1, scale: 1 });
      return;
    }

    const entrance = gsap.fromTo(
      el,
      { opacity: 0, scale: 0.85 },
      { opacity: 1, scale: 1, duration: 1.1, ease: "power3.out" },
    );

    const scrollTween = gsap.to(el, {
      rotationY: 8,
      ease: "none",
      scrollTrigger: {
        trigger: el,
        start: "top center",
        end: "bottom top",
        scrub: 1,
      },
    });

    return () => {
      entrance.kill();
      scrollTween.scrollTrigger?.kill();
      scrollTween.kill();
    };
  }, [reducedMotion]);

  return (
    <div
      ref={containerRef}
      className="h-[380px] w-full max-w-xl sm:h-[460px]"
      style={{ transformStyle: "preserve-3d" }}
    >
      {useStaticFallback ? (
        <HeroFallback />
      ) : (
        <Scene
          getAudioLevel={getAudioLevel}
          reducedMotion={reducedMotion}
          lowPower={lowPower}
        />
      )}
    </div>
  );
}
