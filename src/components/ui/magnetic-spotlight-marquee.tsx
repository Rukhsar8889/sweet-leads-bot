"use client";

import React, { useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

export interface MagneticSpotlightItem {
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  title: string;
  description: string;
}

export interface MagneticSpotlightMarqueeProps {
  items: MagneticSpotlightItem[];
  className?: string;
  /** Seconds for one full loop of the marquee track. */
  speed?: number;
  /** Pause the scroll while any card in the track is hovered. */
  pauseOnHover?: boolean;
  /** Must match the section's background color — used for the left/right
   * edge fades so cards don't hard-clip against the section bounds. */
  fadeColor?: string;
}

const MAGNETIC_PULL = 14;

function MagneticSpotlightCard({ item }: { item: MagneticSpotlightItem }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [spotlight, setSpotlight] = useState({ x: 50, y: 50, opacity: 0 });

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 200, damping: 20, mass: 0.5 });
  const springY = useSpring(y, { stiffness: 200, damping: 20, mass: 0.5 });

  const handleMouseMove = (e: React.MouseEvent) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    // Spotlight follows the raw cursor position (percentage within the card).
    setSpotlight({ x: (relX / rect.width) * 100, y: (relY / rect.height) * 100, opacity: 1 });

    // Magnetic pull: card nudges toward the cursor, clamped to a small range.
    const pullX = ((relX / rect.width) - 0.5) * 2 * MAGNETIC_PULL;
    const pullY = ((relY / rect.height) - 0.5) * 2 * MAGNETIC_PULL;
    x.set(pullX);
    y.set(pullY);
  };

  const handleMouseLeave = () => {
    setSpotlight((s) => ({ ...s, opacity: 0 }));
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ x: springX, y: springY }}
      className={cn(
        "group relative w-[300px] shrink-0 overflow-hidden rounded-2xl border border-black/10",
        "bg-black/[0.02] p-6 backdrop-blur-md transition-colors duration-300",
        "hover:border-primary/50 hover:shadow-[0_0_40px_rgba(253,71,102,0.18)]"
      )}
    >
      {/* Cursor-tracking spotlight */}
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          opacity: spotlight.opacity,
          background: `radial-gradient(220px circle at ${spotlight.x}% ${spotlight.y}%, rgba(253,71,102,0.16), transparent 70%)`,
        }}
      />

      <div className="relative z-10 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
            {item.icon}
          </span>
          {item.badge}
        </div>
        <h3 className="font-heading text-lg font-semibold text-slate-900">{item.title}</h3>
        <p className="text-sm leading-relaxed text-slate-600">{item.description}</p>
      </div>
    </motion.div>
  );
}

export function MagneticSpotlightMarquee({
  items,
  className,
  speed = 28,
  pauseOnHover = true,
  fadeColor = "#0B0F17",
}: MagneticSpotlightMarqueeProps) {
  // Duplicated for a seamless infinite loop.
  const track = [...items, ...items];

  return (
    <div className={cn("relative w-full overflow-hidden", className)}>
      {/* Edge fades so cards don't hard-clip against the section bounds */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16"
        style={{ background: `linear-gradient(to right, ${fadeColor}, transparent)` }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16"
        style={{ background: `linear-gradient(to left, ${fadeColor}, transparent)` }}
      />

      <div
        className={cn("marquee-track flex w-max gap-6 py-2", pauseOnHover && "hover:[animation-play-state:paused]")}
        style={{ animationDuration: `${speed}s` }}
      >
        {track.map((item, i) => (
          <MagneticSpotlightCard key={i} item={item} />
        ))}
      </div>

      <style jsx>{`
        .marquee-track {
          animation-name: marquee-scroll;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
        @keyframes marquee-scroll {
          from {
            transform: translateX(0);
          }
          to {
            transform: translateX(-50%);
          }
        }
      `}</style>
    </div>
  );
}

export default MagneticSpotlightMarquee;
