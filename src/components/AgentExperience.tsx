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
        title="What can your AI sales agent"
        subtitle="An interactive 3D voice & text agent for your website — answers questions, qualifies visitors, and books demos."
        announcementText="AI Voice & Sales Bot Active"
        placeholder="Ask a question or type a prompt to start..."
      />
    </div>
  );
}
