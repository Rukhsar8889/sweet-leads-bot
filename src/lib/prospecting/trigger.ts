import type { BusinessProfileArgs } from "@/lib/crm/business-profile";
import { isSheetsConfigured } from "@/lib/crm/sheets";
import { appendProspectRows, createProspectSpreadsheet } from "@/lib/google-sheets";
import { isResendConfigured, sendEmail } from "@/lib/email/resend";
import { buildLeadSheetDeliveryEmail } from "@/lib/email/templates";
import { runProspectingPipeline } from "./pipeline";
import { buildLeadWorkbook, recordLeadStages } from "./lead-sheet";
import { randomUUID } from "node:crypto";

/** On-demand workflow: create a real XLSX attachment, persist the results
 * to the configured Prospects tab when available, email only the requester,
 * and append stage events to LeadStages. */
export async function createLeadSheetForRequester(
  profile: BusinessProfileArgs,
): Promise<{
  status: "delivered" | "partial" | "unavailable";
  runId: string;
  count: number;
  emailed: boolean;
  prospectsPersisted: boolean;
  reason?: string;
}> {
  const runId = randomUUID();
  const businessName = profile.businessName?.trim();
  const contactEmail = profile.contactEmail?.trim();
  if (!businessName || !profile.serviceNiche || !contactEmail) {
    return {
      status: "unavailable",
      runId,
      count: 0,
      emailed: false,
      prospectsPersisted: false,
      reason: "Business name, service niche, and requester email are required.",
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    return {
      status: "unavailable",
      runId,
      count: 0,
      emailed: false,
      prospectsPersisted: false,
      reason: "The requester email address is not valid.",
    };
  }

  if (!searchIsConfigured()) {
    return {
      status: "unavailable",
      runId,
      count: 0,
      emailed: false,
      prospectsPersisted: false,
      reason: "Public-search provider is not configured.",
    };
  }
  if (!isResendConfigured()) {
    return {
      status: "unavailable",
      runId,
      count: 0,
      emailed: false,
      prospectsPersisted: false,
      reason: "Email delivery is not configured.",
    };
  }

  let stageTrackingAvailable = await recordLeadStages([{
    runId,
    businessName,
    stage: "lead_research_requested",
    status: "started",
    details: "Requester asked Sweet Leads Bot to research prospects and email a spreadsheet.",
  }]);

  const { prospects, searchProviderConfigured } = await runProspectingPipeline({
    serviceNiche: profile.serviceNiche,
    targetAudience: profile.targetAudience,
    targetLocation: profile.targetLocation,
  });
  if (!searchProviderConfigured) {
    const recorded = await recordLeadStages([{
      runId,
      businessName,
      stage: "public_search",
      status: "failed",
      details: "Search provider became unavailable before the run.",
    }]);
    stageTrackingAvailable = stageTrackingAvailable && recorded;
    return { status: "unavailable", runId, count: 0, emailed: false, prospectsPersisted: false, reason: "Public search is unavailable." };
  }

  let prospectsPersisted = false;
  try {
    if (isSheetsConfigured()) {
      await appendProspectRows(businessName, prospects);
      prospectsPersisted = true;
    }
  } catch (error) {
    console.error("[prospecting] central Prospects tab write failed:", error);
  }

  stageTrackingAvailable = (await recordLeadStages([
    { runId, businessName, stage: "public_search_completed", status: "completed", details: `${prospects.length} public search results; all marked unverified.` },
    ...prospects.map((prospect) => ({
      runId,
      businessName,
      stage: "lead_discovered",
      status: "needs_review" as const,
      leadName: prospect.title,
      leadUrl: prospect.url,
      details: `Source: ${prospect.platform}. Qualification requires human review. Query: ${prospect.matchedQuery}`,
    })),
  ])) && stageTrackingAvailable;

  const filename = `sweet-leads-${businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "prospects"}-${runId.slice(0, 8)}.xlsx`;
  let spreadsheetUrl: string | undefined;
  if (isSheetsConfigured()) {
    try {
      const created = await createProspectSpreadsheet({
        businessName,
        requesterEmail: contactEmail,
        runId,
        prospects,
      });
      spreadsheetUrl = created.url;
    } catch (error) {
      console.error("[prospecting] shared Google Sheet creation failed; using XLSX fallback:", error);
    }
  }
  const email = buildLeadSheetDeliveryEmail(businessName, prospects.length, filename, spreadsheetUrl);
  let sheetCreated = !!spreadsheetUrl;
  let emailed = false;

  try {
    const attachment = spreadsheetUrl ? undefined : await buildLeadWorkbook(businessName, prospects, runId);
    sheetCreated = sheetCreated || !!attachment;
    const sheetStageSaved = await recordLeadStages([{
      runId,
      businessName,
      stage: "lead_sheet_created",
      status: sheetCreated ? "completed" : "failed",
      details: spreadsheetUrl
        ? `Native Google Sheet created and shared read-only with requester; ${prospects.length} rows; ${spreadsheetUrl}`
        : `${filename}; ${prospects.length} rows.`,
    }]);
    stageTrackingAvailable = stageTrackingAvailable && sheetStageSaved;
    const result = await sendEmail({
      to: contactEmail,
      subject: email.subject,
      html: email.html,
      attachments: attachment ? [{ filename, content: attachment }] : undefined,
    });
    if (!result) throw new Error("Email provider did not confirm delivery.");
    emailed = true;
    const deliveryStageSaved = await recordLeadStages([{
      runId,
      businessName,
      stage: "requester_email_delivery",
      status: "completed",
      details: `${spreadsheetUrl ? "Google Sheets link" : "XLSX attachment"} emailed to requester. Central Prospects tab persisted: ${prospectsPersisted}.`,
    }]);
    const finalStagesSaved = stageTrackingAvailable && deliveryStageSaved;
    stageTrackingAvailable = stageTrackingAvailable && finalStagesSaved;
    return {
      status: "delivered",
      runId,
      count: prospects.length,
      emailed: true,
      prospectsPersisted,
      reason: !prospectsPersisted
        ? "The lead sheet was emailed, but the central Google Sheets Prospects tab was not updated."
        : !stageTrackingAvailable
          ? "The lead sheet was emailed and prospect rows were saved, but stage history could not be fully written."
          : undefined,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    await recordLeadStages([
      ...(!sheetCreated ? [{ runId, businessName, stage: "lead_sheet_created", status: "failed" as const, details: reason }] : []),
      { runId, businessName, stage: "requester_email_delivery", status: "failed", details: reason },
    ]);
    return { status: "partial", runId, count: prospects.length, emailed, prospectsPersisted, reason };
  }
}

function searchIsConfigured(): boolean {
  return !!process.env.SERPER_API_KEY;
}
