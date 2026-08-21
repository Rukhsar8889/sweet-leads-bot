import type { NextRequest } from "next/server";
import { checkRateLimit } from "@/lib/ai/guardrails";
import { isSerperConfigured } from "@/lib/prospecting/search/serper";
import { runProspectingPipeline } from "@/lib/prospecting/pipeline";
import { isSheetsConfigured } from "@/lib/crm/sheets";
import { appendProspectRows } from "@/lib/google-sheets";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Standalone manual-trigger endpoint for the prospecting pipeline —
 * independent of the chat flow (which triggers the same pipeline
 * automatically via lib/prospecting/trigger.ts once discovery is
 * complete). Useful for testing/ops, or a future "re-run search" button.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`leads-prospect:${ip}`)) {
    return Response.json(
      { error: "Too many requests, please slow down." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { businessName, serviceNiche, targetAudience, targetLocation } =
    (body ?? {}) as Record<string, unknown>;

  if (typeof businessName !== "string" || !businessName.trim()) {
    return Response.json({ error: "businessName is required" }, { status: 400 });
  }
  if (typeof serviceNiche !== "string" || !serviceNiche.trim()) {
    return Response.json({ error: "serviceNiche is required" }, { status: 400 });
  }

  if (!isSerperConfigured()) {
    return Response.json({ status: "skipped", reason: "SERPER_API_KEY not set" });
  }

  try {
    const { prospects, searchProviderConfigured } = await runProspectingPipeline({
      serviceNiche: serviceNiche.trim(),
      targetAudience: typeof targetAudience === "string" ? targetAudience : undefined,
      targetLocation: typeof targetLocation === "string" ? targetLocation : undefined,
    });

    if (!searchProviderConfigured) {
      return Response.json({ status: "skipped", reason: "SERPER_API_KEY not set" });
    }

    if (prospects.length > 0 && isSheetsConfigured()) {
      await appendProspectRows(businessName.trim(), prospects);
    }

    return Response.json({
      status: "completed",
      prospectsFound: prospects.length,
      sheetsWritten: prospects.length > 0 && isSheetsConfigured(),
    });
  } catch (error) {
    console.error("[leads/prospect] pipeline failed:", error);
    return Response.json({ error: "Prospecting failed" }, { status: 502 });
  }
}
