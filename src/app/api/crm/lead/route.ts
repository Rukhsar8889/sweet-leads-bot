import type { NextRequest } from "next/server";
import { appendLeadRow, isSheetsConfigured } from "@/lib/crm/sheets";
import { checkRateLimit } from "@/lib/ai/guardrails";

export const runtime = "nodejs";

/**
 * Public-facing lead capture endpoint, independent of the AI chat flow —
 * for a contact form or any other lead source on the site. The chat's own
 * capture_lead/book_appointment tool calls go through
 * lib/crm/handlers.ts -> lib/crm/sheets.ts directly (same underlying
 * write, no self-HTTP round-trip needed since both run server-side
 * already).
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`crm:${ip}`)) {
    return Response.json(
      { error: "Too many requests, please slow down." },
      { status: 429 },
    );
  }

  if (!isSheetsConfigured()) {
    return Response.json(
      { error: "Lead capture is not configured yet." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { name, contact, interest, preferredTime, sourcePage } = (body ??
    {}) as Record<string, unknown>;

  if (typeof contact !== "string" || !contact.trim()) {
    return Response.json({ error: "contact is required" }, { status: 400 });
  }

  try {
    await appendLeadRow({
      timestamp: new Date().toISOString(),
      type: preferredTime ? "appointment" : "lead",
      name: typeof name === "string" ? name : undefined,
      contact: contact.trim(),
      interest: typeof interest === "string" ? interest : undefined,
      preferredTime:
        typeof preferredTime === "string" ? preferredTime : undefined,
      sourcePage: typeof sourcePage === "string" ? sourcePage : undefined,
    });
    return Response.json({ status: "recorded" });
  } catch (error) {
    console.error("[crm] /api/crm/lead failed:", error);
    return Response.json(
      { error: "Failed to record lead" },
      { status: 502 },
    );
  }
}
