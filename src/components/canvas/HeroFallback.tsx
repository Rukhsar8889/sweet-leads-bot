"use client";

/**
 * Static (or CSS-only, reduced-motion-safe) stand-in for the WebGL hero
 * mesh — used when WebGL is unavailable or the device is too low-power to
 * justify shipping/running Three.js at all. No JS render loop, no GL
 * context, no bundle cost beyond this component.
 */
export function HeroFallback() {
  return (
    <div className="flex h-[380px] w-full max-w-xl items-center justify-center sm:h-[460px]">
      <div
        className="h-56 w-56 rounded-full sm:h-72 sm:w-72"
        style={{
          background:
            "radial-gradient(circle at 35% 30%, var(--accent) 0%, var(--primary) 55%, transparent 75%)",
          boxShadow: "0 0 80px 10px rgba(124, 58, 237, 0.35)",
          animation: "hero-fallback-pulse 6s ease-in-out infinite",
        }}
      />
      <style>{`
        @media (prefers-reduced-motion: reduce) {
          @keyframes hero-fallback-pulse { 0%, 100% { transform: scale(1); } }
        }
        @media (prefers-reduced-motion: no-preference) {
          @keyframes hero-fallback-pulse {
            0%, 100% { transform: scale(1); opacity: 0.95; }
            50% { transform: scale(1.04); opacity: 1; }
          }
        }
      `}</style>
    </div>
  );
}
