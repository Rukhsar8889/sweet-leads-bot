"use client";

import { BoltStyleChat } from "@/components/ui/bolt-style-chat";

/**
 * Gemini-style single-viewport app shell. BoltStyleChat owns the full
 * `h-screen overflow-hidden` layout (sidebar, sticky header, scrollable
 * message stream, sticky input) — wrapping it in additional scrollable
 * marketing content here would reintroduce the nested/competing
 * scrollbars this layout was refactored to fix. This component is just
 * the mount point.
 */
export function AgentExperience() {
  return (
    <div className="h-screen w-full overflow-hidden bg-[#0f0f0f] text-white" suppressHydrationWarning>
      <BoltStyleChat
        title="What can your leads bot"
        subtitle="An AI chat assistant that answers visitor questions and captures lead details. Google Sheets and public-search prospecting depend on configuration."
        announcementText="AI Sales Agent"
        placeholder="Ask a question or type a prompt to start..."
      />
    </div>
  );
}
