"use client";

import { motion } from "framer-motion";
import { Radar, BrainCircuit, Workflow, Sparkles } from "lucide-react";
import {
  MagneticSpotlightMarquee,
  type MagneticSpotlightItem,
} from "@/components/ui/magnetic-spotlight-marquee";
import { FlipText } from "@/components/ui/flip-text";

const PROCESS_STEPS: MagneticSpotlightItem[] = [
  {
    icon: <Radar className="size-5" />,
    badge: <StepBadge n={1} />,
    title: "Ingest & Capture",
    description:
      "A visitor opens the website chat and shares a question or inquiry. The bot can capture contact details when the visitor provides them.",
  },
  {
    icon: <BrainCircuit className="size-5" />,
    badge: <StepBadge n={2} />,
    title: "AI Qualification & Scoring",
    description:
      "The AI responds to the visitor and can collect lead details through the chat flow. Responses depend on the configured AI provider and prompt.",
  },
  {
    icon: <Workflow className="size-5" />,
    badge: <StepBadge n={3} />,
    title: "Automated CRM Handshake",
    description:
      "When Google Sheets credentials are configured, captured lead details can be logged there. Native CRM and calendar integrations are not currently available.",
  },
];

function StepBadge({ n }: { n: number }) {
  return (
    <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-white shadow-[0_0_16px_rgba(253,71,102,0.5)]">
      {n}
    </span>
  );
}

export function About() {
  return (
    <section id="about" className="relative isolate w-full overflow-hidden bg-gray-100 py-24 sm:py-32">
      {/* Ambient red glows, consistent with the rest of the page */}
      <div
        className="pointer-events-none absolute left-1/4 top-0 -z-0 h-[380px] w-[380px] -translate-y-1/3 rounded-full opacity-25 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(253,71,102,0.35) 0%, transparent 70%)" }}
      />
      <div
        className="pointer-events-none absolute right-1/4 bottom-0 -z-0 h-[380px] w-[380px] translate-y-1/3 rounded-full opacity-20 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(253,71,102,0.4) 0%, transparent 70%)" }}
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="flex flex-col items-center text-center"
        >
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-black/10 bg-black/[0.03] px-4 py-1.5 text-xs font-medium text-slate-700 backdrop-blur-md">
            <Sparkles className="size-3.5 text-primary" />
            How It Works
          </span>
          <h2 className="font-heading text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            <FlipText className="text-shadow-sm" duration={2.4} loop={false}>From traffic to</FlipText>{" "}
            <FlipText className="text-primary text-shadow-sm" duration={2.4} delay={0.15} loop={false}>
              qualified pipeline
            </FlipText>
          </h2>
          <p className="mt-4 max-w-xl text-base text-slate-600 sm:text-lg">
            The current flow is website chat, AI-assisted qualification, and optional Google Sheets lead logging.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mt-16"
        >
          <MagneticSpotlightMarquee items={PROCESS_STEPS} fadeColor="#f3f4f6" />
        </motion.div>
      </div>
    </section>
  );
}

export default About;
