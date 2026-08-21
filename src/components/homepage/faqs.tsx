"use client";

import { motion } from "framer-motion";
import { HelpCircle } from "lucide-react";
import { FaqAccordion, type FaqItem } from "@/components/ui/faq-accordion";
import { FlipText } from "@/components/ui/flip-text";

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "How does Sweet Leads Bot integrate with my existing CRM?",
    answer:
      "Sweet Leads Bot connects natively to HubSpot, Salesforce, Pipedrive, and most major CRMs via one-click OAuth, or through our open webhook and REST API for custom stacks. Qualified leads sync in real time — no CSV exports, no manual re-entry.",
  },
  {
    question: "Is the AI capable of qualifying leads 24/7 in real-time?",
    answer:
      "Yes. The AI agent monitors and engages prospects around the clock, asking qualification questions, scoring responses, and routing hot leads to your team the moment they're ready — even while you sleep.",
  },
  {
    question: "How accurate is the lead scoring mechanism?",
    answer:
      "Our scoring model is trained on intent signals, firmographic data, and conversational context, and is continuously refined against your closed-won outcomes. Most teams see scoring accuracy improve to 90%+ match rates within the first few weeks of use.",
  },
  {
    question: "Can I customize the qualification questions the bot asks?",
    answer:
      "Absolutely. You define the qualification framework — budget, authority, need, timeline, or your own custom criteria — and the bot adapts its conversation flow and follow-up questions accordingly, no code required.",
  },
  {
    question: "What is the setup and onboarding process like?",
    answer:
      "Most teams are live within a day. Connect your CRM, define your ideal customer profile and qualification criteria, and Sweet Leads Bot starts discovering and qualifying prospects immediately. Our team is available throughout onboarding to fine-tune the pipeline.",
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
