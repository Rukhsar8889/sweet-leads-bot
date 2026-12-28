"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Search, Radar, CheckCircle2, Flame } from "lucide-react";
import { PerspectiveGrid } from "@/components/ui/perspective-grid";
import { FlipText } from "@/components/ui/flip-text";

const PIPELINE_ROWS = [
  { icon: Search, label: "Visitor starts a chat", detail: "Step 1" },
  { icon: Radar, label: "AI answers and qualifies", detail: "Step 2" },
  { icon: CheckCircle2, label: "Lead details are captured", detail: "Step 3" },
  { icon: Flame, label: "Optional Google Sheets logging", detail: "When configured" },
] as const;

const FLOATING_PARTICLES = [
  { top: "8%", left: "12%", size: 6, delay: 0 },
  { top: "20%", left: "85%", size: 4, delay: 0.6 },
  { top: "70%", left: "6%", size: 5, delay: 1.1 },
  { top: "85%", left: "78%", size: 7, delay: 0.3 },
  { top: "42%", left: "94%", size: 4, delay: 1.6 },
  { top: "55%", left: "-2%", size: 5, delay: 0.9 },
] as const;

// Light, muted shades cycled per tile so hovering different blocks lights
// them up in different fresh colors instead of one uniform tint.
const GRID_HOVER_COLORS = [
  "hover:bg-sky-300/55 dark:hover:bg-sky-300/45",
  "hover:bg-[#b5b76c]/55 dark:hover:bg-[#b5b76c]/45",
  "hover:bg-emerald-300/55 dark:hover:bg-emerald-300/45",
];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay, ease: "easeOut" as const },
  }),
};

export function Hero() {
  const router = useRouter();

  return (
    <section id="home" className="relative isolate flex min-h-screen w-full items-center overflow-hidden bg-[#0f0f0f] px-6 py-24">
      {/* Immersive interactive grid background — tiles light up on hover */}
      <div className="absolute inset-0 z-0">
        {/* This section is always dark (no light/dark toggle in this app),
         * so PerspectiveGrid's own light-mode bg-white/--fade-stop default
         * is overridden here rather than left to follow OS preference. */}
        <PerspectiveGrid
          gridSize={40}
          showOverlay={false}
          tileHoverColors={GRID_HOVER_COLORS}
          tileBorderClassName="border-gray-700"
          className="h-full w-full bg-[#0f0f0f] dark:bg-[#0f0f0f] [--fade-stop:#0f0f0f] dark:[--fade-stop:#0f0f0f]"
        />
      </div>

      <div className="relative z-20 mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-16 md:grid-cols-2 md:gap-12">
        {/* Left column */}
        <div className="flex flex-col items-center text-center md:items-start md:text-left">
          <motion.span
            initial="hidden"
            animate="show"
            custom={0}
            variants={fadeUp}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 text-xs font-medium text-white/90 backdrop-blur-md"
          >
            <Sparkles className="size-3.5 text-primary" />
            Next-Gen AI Sales Agent
          </motion.span>

          <motion.h1
            initial="hidden"
            animate="show"
            custom={0.1}
            variants={fadeUp}
            className="font-heading text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl"
          >
            <FlipText className="text-shadow-sm" duration={2.4} loop={false}>Automate Your</FlipText>{" "}
            <FlipText className="text-primary text-shadow-sm" duration={2.4} delay={0.15} loop={false}>
              Lead Qualification
            </FlipText>{" "}
            <FlipText className="text-shadow-sm" duration={2.4} delay={0.3} loop={false}>Instantly.</FlipText>
          </motion.h1>

          <motion.p
            initial="hidden"
            animate="show"
            custom={0.2}
            variants={fadeUp}
            className="mt-6 max-w-lg text-base text-slate-400 sm:text-lg"
          >
            Sweet Leads Bot answers website visitors, qualifies inquiries in chat, and can save lead details to Google Sheets when configured.
          </motion.p>

          <motion.div
            initial="hidden"
            animate="show"
            custom={0.3}
            variants={fadeUp}
            className="mt-10 flex flex-col gap-4 sm:flex-row"
          >
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => router.push("/chat-with-bot")}
              className="flex items-center justify-center gap-2 rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-white shadow-[0_0_30px_rgba(253,71,102,0.45)] transition-shadow hover:shadow-[0_0_45px_rgba(253,71,102,0.65)]"
            >
              Try For Free
              <ArrowRight className="size-4" />
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => document.querySelector("#contact")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.02] px-7 py-3.5 text-sm font-semibold text-white/90 backdrop-blur-md transition-colors hover:border-primary/50 hover:text-primary"
            >
              Build Your Custom Agent
            </motion.button>
          </motion.div>
        </div>

        {/* Right column: floating glassmorphism pipeline card */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.2, ease: "easeOut" }}
          className="relative mx-auto w-full max-w-md"
        >
          {/* Ambient glow behind the card */}
          <div
            className="absolute -inset-10 -z-10 rounded-full opacity-60 blur-3xl"
            style={{ background: "radial-gradient(circle, rgba(253,71,102,0.35) 0%, transparent 70%)" }}
          />

          {/* Floating particles */}
          {FLOATING_PARTICLES.map((p, i) => (
            <motion.span
              key={i}
              className="absolute rounded-full bg-primary/70 shadow-[0_0_12px_rgba(253,71,102,0.8)]"
              style={{ top: p.top, left: p.left, width: p.size, height: p.size }}
              animate={{ y: [0, -14, 0], opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 3.5, repeat: Infinity, delay: p.delay, ease: "easeInOut" }}
            />
          ))}

          <div className="relative rounded-2xl border border-white/10 bg-white/[0.05] p-6 shadow-2xl backdrop-blur-xl">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Example Workflow</span>
              <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
                </span>
                Example
              </span>
            </div>

            <div className="flex flex-col gap-3">
              {PIPELINE_ROWS.map((row, i) => (
                <motion.div
                  key={row.label}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 + i * 0.15 }}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                      <row.icon className="size-4" />
                    </span>
                    <span className="text-sm text-slate-200">{row.label}</span>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-slate-500">{row.detail}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export default Hero;
