"use client";

import { useState, type FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Phone, MapPin, Send, Loader2, CheckCircle2 } from "lucide-react";
import { PerspectiveGrid } from "@/components/ui/perspective-grid";
import { FlipText } from "@/components/ui/flip-text";
import { cn } from "@/lib/utils";

const PROJECT_TYPES = [
  "General Inquiry",
  "Web or App Development",
  "AI Automation & Agents",
] as const;

type ProjectType = (typeof PROJECT_TYPES)[number];
type SubmitState = "idle" | "loading" | "success" | "error";

// Cycled across grid tiles so hovering the background lights up in a mix of
// brand colors instead of one flat tint.
const CONTACT_GRID_HOVER_COLORS = [
  "hover:bg-primary/40 dark:hover:bg-primary/30",
  "hover:bg-rose-400/40 dark:hover:bg-rose-400/30",
  "hover:bg-secondary/40 dark:hover:bg-secondary/30",
  "hover:bg-amber-400/40 dark:hover:bg-amber-400/30",
  "hover:bg-violet-400/40 dark:hover:bg-violet-400/30",
];

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white/70 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/30 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500";

export function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [projectType, setProjectType] = useState<ProjectType>(PROJECT_TYPES[0]);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<SubmitState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    setErrorMessage(null);

    try {
      const res = await fetch("/api/crm/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          contact: email,
          interest: `${projectType}: ${message}`,
          sourcePage: "homepage-contact",
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || "Something went wrong. Please try again.");
      }

      setStatus("success");
      setName("");
      setEmail("");
      setMessage("");
      setProjectType(PROJECT_TYPES[0]);
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  };

  return (
    <section id="contact" className="relative isolate w-full overflow-hidden bg-white py-24 dark:bg-black sm:py-32">
      {/* Immersive 3D grid background, full-bleed behind everything else in this section */}
      <div className="absolute inset-0 z-0">
        <PerspectiveGrid
          gridSize={32}
          fadeRadius={70}
          className="h-full w-full"
          tileHoverColors={CONTACT_GRID_HOVER_COLORS}
        />
      </div>

      <div className="relative z-20 mx-auto grid w-full max-w-6xl grid-cols-1 gap-16 px-6 lg:grid-cols-2 lg:gap-12">
        {/* Left: headline, value prop, contact details */}
        <div className="flex flex-col justify-center">
          <motion.h2
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="font-heading text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl"
          >
            <FlipText className="text-shadow-sm" duration={2.4} loop={false}>Let&apos;s build something</FlipText>{" "}
            <FlipText
              className="bg-gradient-to-r from-primary to-rose-400 bg-clip-text text-transparent"
              duration={2.4}
              delay={0.15}
              loop={false}
            >
              worth talking about
            </FlipText>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mt-4 max-w-md text-base text-slate-600 dark:text-slate-400 sm:text-lg"
          >
            Tell us about your project and we&apos;ll get back to you within one business day — no forms
            disappearing into a void, no auto-reply and silence.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mt-10 flex flex-col gap-5"
          >
            <a
              href="mailto:rukhsar.nasir.pro@gmail.com"
              className="flex items-center gap-3 text-slate-700 transition-colors hover:text-primary dark:text-slate-300"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white/70 dark:border-white/10 dark:bg-white/[0.04]">
                <Mail className="size-4" />
              </span>
              rukhsar.nasir.pro@gmail.com
            </a>
            <a
              href="tel:+971566580065"
              className="flex items-center gap-3 text-slate-700 transition-colors hover:text-primary dark:text-slate-300"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white/70 dark:border-white/10 dark:bg-white/[0.04]">
                <Phone className="size-4" />
              </span>
             +971 56 658 0065
            </a>
            <div className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white/70 dark:border-white/10 dark:bg-white/[0.04]">
                <MapPin className="size-4" />
              </span>
              Remote-first, working worldwide
            </div>
          </motion.div>
        </div>

        {/* Right: glassmorphism form card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className={cn(
            "relative z-20 rounded-2xl border border-slate-200 bg-white/70 p-6 shadow-xl backdrop-blur-xl sm:p-8",
            "dark:border-white/10 dark:bg-white/[0.05] dark:shadow-primary/5",
            "before:pointer-events-none before:absolute before:-inset-px before:rounded-2xl before:bg-gradient-to-b before:from-primary/20 before:to-transparent before:opacity-40",
          )}
        >
          <AnimatePresence mode="wait">
            {status === "success" ? (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex flex-col items-center justify-center gap-3 py-16 text-center"
              >
                <CheckCircle2 className="size-12 text-primary" />
                <h3 className="font-heading text-xl font-semibold text-slate-900 dark:text-white">Message sent</h3>
                <p className="max-w-xs text-sm text-slate-600 dark:text-slate-400">
                  Thanks for reaching out — we&apos;ll be in touch shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setStatus("idle")}
                  className="mt-2 text-sm font-medium text-primary hover:underline"
                >
                  Send another message
                </button>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onSubmit={handleSubmit}
                className="flex flex-col gap-4"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Full name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jane Doe"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Email address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jane@company.com"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Project type
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {PROJECT_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setProjectType(type)}
                        className={cn(
                          "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                          projectType === type
                            ? "border-primary bg-primary text-white"
                            : "border-slate-300 text-slate-600 hover:border-primary/50 hover:text-primary dark:border-white/10 dark:text-slate-400",
                        )}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us a bit about what you're looking to build..."
                    className={cn(inputClass, "resize-none")}
                  />
                </div>

                {status === "error" && errorMessage && (
                  <p role="alert" className="text-sm text-red-500">
                    {errorMessage}
                  </p>
                )}

                <motion.button
                  type="submit"
                  disabled={status === "loading"}
                  whileHover={{ scale: status === "loading" ? 1 : 1.02 }}
                  whileTap={{ scale: status === "loading" ? 1 : 0.98 }}
                  className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-primary/25 transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {status === "loading" ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      Send message
                      <Send className="size-4" />
                    </>
                  )}
                </motion.button>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}

export default Contact;
