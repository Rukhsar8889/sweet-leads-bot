"use client";

import { useState } from "react";
import { Hero3DLoader } from "@/components/canvas/Hero3DLoader";
import { ChatDrawer } from "@/components/chat/ChatDrawer";
import { useAudioLevel } from "@/hooks/useAudioLevel";

const FEATURES = [
  {
    title: "Understands your visitors",
    body: "Answers product questions honestly, in a natural spoken or typed conversation — no scripted menus.",
  },
  {
    title: "Captures every lead",
    body: "The moment a visitor shows real interest, their contact info and intent are recorded automatically.",
  },
  {
    title: "Available around the clock",
    body: "No wait time, no time zones. The agent picks up the conversation the instant someone lands on the page.",
  },
];

export function AgentExperience() {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const { getLevel, connectMic, connectElement } = useAudioLevel();

  return (
    <div
      className="flex flex-1 flex-col bg-background"
      suppressHydrationWarning
    >
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border/60 bg-background/80 px-6 py-4 backdrop-blur-sm sm:px-10">
        <span className="font-heading text-lg font-semibold text-foreground">
          AI Sales Agent
        </span>
        <button
          onClick={() => setIsChatOpen(true)}
          className="rounded-full border border-border px-4 py-1.5 font-body text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Talk to us
        </button>
      </header>

      <main className="flex flex-1 flex-col items-center gap-24 px-6 py-16 sm:px-10">
        <section className="flex w-full max-w-3xl flex-col items-center gap-6 text-center">
          <Hero3DLoader getAudioLevel={getLevel} />
          <h1 className="font-heading text-4xl font-semibold text-foreground sm:text-5xl">
            A sales agent that never sleeps
          </h1>
          <p className="max-w-xl font-body text-muted-foreground">
            An interactive 3D voice and text agent for your website — it
            answers questions, qualifies visitors, and books demos while
            you focus on everything else.
          </p>
          <button
            onClick={() => setIsChatOpen(true)}
            className="rounded-full bg-primary px-6 py-2.5 font-body text-sm font-medium text-on-primary transition-colors hover:opacity-90"
          >
            Start a conversation
          </button>
        </section>

        <section className="grid w-full max-w-4xl gap-6 sm:grid-cols-3">
          {FEATURES.map((feature, i) => (
            <div key={feature.title} className="glass rounded-2xl p-6">
              <span className="font-heading text-sm text-primary">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h2 className="mt-2 font-heading text-lg font-semibold text-foreground">
                {feature.title}
              </h2>
              <p className="mt-2 font-body text-sm text-muted-foreground">
                {feature.body}
              </p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-border/60 px-6 py-8 text-center font-body text-xs text-muted-foreground sm:px-10">
        © {new Date().getFullYear()} AI Sales Agent. Built with Next.js,
        Three.js, and a fallback chain across four LLM providers.
      </footer>

      <ChatDrawer
        isOpen={isChatOpen}
        onOpenChange={setIsChatOpen}
        connectMic={connectMic}
        onAudioElementReady={connectElement}
      />
    </div>
  );
}
