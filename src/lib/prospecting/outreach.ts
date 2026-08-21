import {
  getProspectRows,
  getOutreachRows,
  appendOutreachRows,
} from "@/lib/google-sheets";
import { isSheetsConfigured } from "@/lib/crm/sheets";
import { isResendConfigured, sendEmail } from "@/lib/email/resend";
import { buildOutreachPitchEmail } from "@/lib/email/templates";
import { isWhatsAppConfigured, sendWhatsAppTemplateMessage } from "@/lib/whatsapp/client";
import type { Prospect } from "./types";

export type OutreachChannel = "email" | "whatsapp";

export type OutreachAttempt = {
  prospectUrl: string;
  channel: OutreachChannel;
  contact?: string;
  status: "sent" | "failed" | "skipped";
  error?: string;
  timestamp: string;
};

const MAX_OUTREACH_BATCH = 25;
const CONCURRENCY = 5;

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE_RE = /\+?\d[\d\s().-]{7,}\d/;

/** Best-effort contact extraction from a search-result snippet/title.
 * Search results don't reliably contain a real contact channel — prospects
 * with nothing extractable are logged as "skipped", never guessed at. */
export function extractContactFromSnippet(
  snippet: string,
  title: string,
): { email?: string; phone?: string } {
  const text = `${title} ${snippet}`;
  const email = text.match(EMAIL_RE)?.[0];
  const phone = text.match(PHONE_RE)?.[0];
  return { email, phone };
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;

  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, worker),
  );
  return results;
}

function rowToProspect(row: string[]): Prospect | null {
  // [Timestamp, BusinessName, Platform, Title, URL, Snippet, MatchedQuery]
  const [timestamp, , platform, title, url, snippet, matchedQuery] = row;
  if (!url) return null;
  return {
    platform: platform as Prospect["platform"],
    title: title ?? "",
    url,
    snippet: snippet ?? "",
    matchedQuery: matchedQuery ?? "",
    discoveredAt: timestamp ?? "",
  };
}

async function sendOne(
  businessName: string,
  prospect: Prospect,
  channel: OutreachChannel,
): Promise<OutreachAttempt> {
  const timestamp = new Date().toISOString();
  const { email, phone } = extractContactFromSnippet(prospect.snippet, prospect.title);

  if (channel === "email") {
    if (!email) {
      return { prospectUrl: prospect.url, channel, status: "skipped", error: "no contact found", timestamp };
    }
    if (!isResendConfigured()) {
      return { prospectUrl: prospect.url, channel, contact: email, status: "skipped", error: "email not configured", timestamp };
    }
    try {
      const { subject, html } = buildOutreachPitchEmail(businessName, prospect);
      await sendEmail({ to: email, subject, html });
      return { prospectUrl: prospect.url, channel, contact: email, status: "sent", timestamp };
    } catch (error) {
      return {
        prospectUrl: prospect.url,
        channel,
        contact: email,
        status: "failed",
        error: error instanceof Error ? error.message : String(error),
        timestamp,
      };
    }
  }

  // channel === "whatsapp"
  if (!phone) {
    return { prospectUrl: prospect.url, channel, status: "skipped", error: "no contact found", timestamp };
  }
  if (!isWhatsAppConfigured()) {
    return { prospectUrl: prospect.url, channel, contact: phone, status: "skipped", error: "whatsapp not configured", timestamp };
  }
  try {
    await sendWhatsAppTemplateMessage(phone, [businessName]);
    return { prospectUrl: prospect.url, channel, contact: phone, status: "sent", timestamp };
  } catch (error) {
    return {
      prospectUrl: prospect.url,
      channel,
      contact: phone,
      status: "failed",
      error: error instanceof Error ? error.message : String(error),
      timestamp,
    };
  }
}

/** Sends outreach messages to the prospects already found for a business.
 * Only ever called from the start_outreach tool, which the model must not
 * invoke without the business owner's explicit go-ahead (see
 * lib/ai/tools.ts). Capped batch + bounded concurrency keeps a single run
 * inside the chat route's maxDuration, since this runs synchronously
 * (awaited) so the model can report a truthful sent/failed count. */
export async function runOutreachBatch(
  businessName: string,
  channels: OutreachChannel[],
): Promise<OutreachAttempt[]> {
  if (!isSheetsConfigured()) return [];

  const [prospectRows, outreachRows] = await Promise.all([
    getProspectRows(businessName),
    getOutreachRows(businessName),
  ]);

  const alreadyContacted = new Set(outreachRows.map((r) => r[2])); // ProspectURL column
  const prospects = prospectRows
    .map(rowToProspect)
    .filter((p): p is Prospect => p !== null && !alreadyContacted.has(p.url))
    .slice(0, MAX_OUTREACH_BATCH);

  const jobs = prospects.flatMap((prospect) =>
    channels.map((channel) => ({ prospect, channel })),
  );

  const attempts = await mapWithConcurrency(jobs, CONCURRENCY, ({ prospect, channel }) =>
    sendOne(businessName, prospect, channel),
  );

  if (attempts.length > 0) {
    await appendOutreachRows(
      businessName,
      attempts.map((a) => ({
        prospectUrl: a.prospectUrl,
        channel: a.channel,
        contact: a.contact,
        status: a.status,
        error: a.error,
      })),
    );
  }

  return attempts;
}
