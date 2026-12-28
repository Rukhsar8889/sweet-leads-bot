import { Resend } from "resend";
import { withRetry } from "@/lib/net/retry";

export function isResendConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}

export function fromAddress(): string {
  return process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
}

// Lazily constructed so importing this module never throws when
// RESEND_API_KEY is unset (mirrors the rest of this codebase's
// isXConfigured()-gated, degrade-not-crash convention).
let client: Resend | null = null;
function getClient(): Resend {
  if (!client) client = new Resend(process.env.RESEND_API_KEY);
  return client;
}

/** Sends one email via Resend. Returns null (never throws) when Resend
 * isn't configured, matching the isSheetsConfigured()-style graceful-no-op
 * convention used elsewhere in this codebase. */
export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{ filename: string; content: Buffer | string }>;
}): Promise<{ id: string } | null> {
  if (!isResendConfigured()) return null;

  const { data, error } = await withRetry(
    () =>
      getClient().emails.send({
        from: fromAddress(),
        to: params.to,
        subject: params.subject,
        html: params.html,
        attachments: params.attachments,
      }),
    { attempts: 2 },
  );

  if (error) {
    throw new Error(`Resend send failed: ${error.message}`);
  }

  return data ? { id: data.id } : null;
}
