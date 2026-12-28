import ExcelJS from "exceljs";
import { appendRowsToSheet, ensureSheetTab } from "@/lib/google-sheets";
import { isSheetsConfigured } from "@/lib/crm/sheets";
import type { Prospect } from "./types";

export type LeadStage = {
  runId: string;
  businessName: string;
  stage: string;
  status: "started" | "completed" | "failed" | "needs_review";
  leadName?: string;
  leadUrl?: string;
  details?: string;
};

/** Stage history is append-only so retries never rewrite earlier evidence. */
export async function recordLeadStages(stages: LeadStage[]): Promise<boolean> {
  if (stages.length === 0) return true;
  if (!isSheetsConfigured()) return false;
  try {
    await ensureSheetTab("LeadStages");
    await appendRowsToSheet(
      "LeadStages",
      stages.map((stage) => [
        stage.runId,
        stage.businessName,
        stage.stage,
        stage.status,
        stage.leadName ?? "",
        stage.leadUrl ?? "",
        stage.details ?? "",
      ]),
    );
    return true;
  } catch (error) {
    console.error("[prospecting] LeadStages write failed:", error);
    return false;
  }
}

export async function buildLeadWorkbook(
  businessName: string,
  prospects: Prospect[],
  runId: string,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Sweet Leads Bot";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Prospect Leads");
  sheet.columns = [
    { header: "Business", key: "business", width: 28 },
    { header: "Source platform", key: "platform", width: 22 },
    { header: "Public result title", key: "title", width: 42 },
    { header: "Public URL", key: "url", width: 58 },
    { header: "Search evidence snippet", key: "snippet", width: 72 },
    { header: "Matched query", key: "query", width: 58 },
    { header: "Discovered at (UTC)", key: "discoveredAt", width: 26 },
    { header: "Qualification", key: "qualification", width: 30 },
  ];
  sheet.addRows(
    prospects.map((prospect) => ({
      business: businessName,
      platform: prospect.platform,
      title: prospect.title,
      url: prospect.url,
      snippet: prospect.snippet,
      query: prospect.matchedQuery,
      discoveredAt: prospect.discoveredAt,
      qualification: "Unverified — review public site before outreach",
    })),
  );
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF18324B" },
  };
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  const notes = workbook.addWorksheet("Run Notes");
  notes.addRows([
    ["Run ID", runId],
    ["Business", businessName],
    ["Created (UTC)", new Date().toISOString()],
    ["Lead count", prospects.length],
    ["Evidence policy", "Search-result evidence only. Each lead requires human review of the official website and public business details."],
    ["Outreach", "No prospect was contacted by generating this sheet."],
  ]);
  notes.columns = [{ width: 24 }, { width: 110 }];
  const bytes = await workbook.xlsx.writeBuffer();
  return Buffer.from(bytes);
}
