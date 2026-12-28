"use client";

import { motion } from "framer-motion";
import { HelpCircle } from "lucide-react";
import { FaqAccordion, type FaqItem } from "@/components/ui/faq-accordion";
import { FlipText } from "@/components/ui/flip-text";

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "How are captured leads stored?",
    answer:
      "When Google Sheets credentials are configured, captured lead details can be written to the configured spreadsheet. Native HubSpot, Salesforce, and Pipedrive integrations are not currently available.",
  },
  {
    question: "What can the AI chat do?",
    answer:
      "Visitors can chat with the AI, ask questions, and share contact or business details. It does not monitor social platforms or independently find prospects in real time.",
  },
  {
    question: "Does the app provide a verified lead-scoring accuracy?",
    answer:
      "No verified accuracy metric is currently available. AI responses are generated from the configured provider and conversation context, so they should be reviewed.",
  },
  {
    question: "Can the chat collect qualification details?",
    answer:
      "The chat can collect details through its configured prompt and tools. A self-service qualification-question editor is not currently available.",
  },
  {
    question: "What needs to be configured before lead capture works?",
    answer:
      "AI provider credentials are needed for AI replies. Google Sheets service-account credentials and a spreadsheet ID are needed for spreadsheet logging. Without Sheets configuration, lead capture reports that it is unavailable.",
  },
];

export function Faqs() {
  return (
    <section id="faqs" className="relative isolate w-full overflow-hidden bg-[#0B0F17] py-24 sm:py-32">
      {/* Ambient red glows */}
      <div
        className="pointer-events-none absolute left-1/2 top-0 -z-0 h-[420px] w-[720px] -translate-x-1/2 -translate-y-1/3 rounded-full opacity-30 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(253,71,102,0.35) 0%, transparent 70%)" }}
      />
      <div
        className="pointer-events-none absolute bottom-0 right-0 -z-0 h-[320px] w-[320px] translate-x-1/3 translate-y-1/3 rounded-full opacity-20 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(253,71,102,0.4) 0%, transparent 70%)" }}
      />

      <div className="relative z-10 mx-auto w-full max-w-3xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="flex flex-col items-center text-center"
        >
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 text-xs font-medium text-white/90 backdrop-blur-md">
            <HelpCircle className="size-3.5 text-primary" />
            FAQ
          </span>
          <h2 className="font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            <FlipText className="text-shadow-sm" duration={2.4} loop={false}>Got Questions?</FlipText>{" "}
            <FlipText className="text-primary text-shadow-sm" duration={2.4} delay={0.15} loop={false}>
              We&apos;ve Got Answers.
            </FlipText>
          </h2>
          <p className="mt-4 max-w-xl text-base text-slate-400 sm:text-lg">
            Everything you need to know about how Sweet Leads Bot automates your qualification
            pipeline.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mt-14"
        >
          <FaqAccordion items={FAQ_ITEMS} title="" />
        </motion.div>
      </div>
    </section>
  );
}

export default Faqs;
