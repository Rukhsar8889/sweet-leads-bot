import type { ToolCall, ToolResult } from "../ai/types";
import { appendLeadRow, isSheetsConfigured } from "./sheets";
import { normalizeBusinessProfileArgs, isDiscoveryComplete } from "./business-profile";
import { runOutreachBatch, type OutreachChannel } from "../prospecting/outreach";
import { createLeadSheetForRequester } from "../prospecting/trigger";
import { researchLeadForMaturation } from "../prospecting/maturation";
import { randomUUID } from "node:crypto";

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/**
 * If Sheets credentials aren't configured yet, the conversation should
 * still work — log and confirm to the visitor instead of breaking the
 * chat. Once GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY /
 * GOOGLE_SHEET_ID are set, this same code path writes real rows.
 */
async function captureLead(args: Record<string, unknown>) {
  const contact =
    asString(args.contact) ?? asString(args.email) ?? asString(args.phone);
  if (!contact) {
    return {
      status: "error" as const,
      error: "email, phone, or contact is required",
    };
  }

  const row = {
    timestamp: new Date().toISOString(),
    type: "lead" as const,
    name: asString(args.name),
    contact,
    interest: asString(args.interest),
  };

  if (!isSheetsConfigured()) {
    console.warn(
      "[crm] Sheets not configured — capture_lead logged only:",
      row,
    );
    return { status: "recorded" as const, persisted: false, ...row };
  }

  await appendLeadRow(row);
  return { status: "recorded" as const, persisted: true, ...row };
}

async function bookAppointment(args: Record<string, unknown>) {
  const contact = asString(args.contact);
  const preferredTime = asString(args.preferredTime);
  if (!contact || !preferredTime) {
    return {
      status: "error" as const,
      error: "contact and preferredTime are required",
    };
  }

  const row = {
    timestamp: new Date().toISOString(),
    type: "appointment" as const,
    name: asString(args.name),
    contact,
    preferredTime,
  };

  if (!isSheetsConfigured()) {
    console.warn(
      "[crm] Sheets not configured — book_appointment logged only:",
      row,
    );
    return { status: "booked" as const, persisted: false, ...row };
  }

  await appendLeadRow(row);
  return { status: "booked" as const, persisted: true, ...row };
}

/**
 * Business/client identification isn't part of the retry-backed CRM lead
 * pipeline (lib/crm/sheets.ts) — it's only logged to the Users tab, which
 * app/api/chat/route.ts does directly via lib/google-sheets.ts using the
 * raw tool-call arguments. This handler just validates and confirms back
 * to the model.
 */
async function registerBusiness(args: Record<string, unknown>) {
  const profile = normalizeBusinessProfileArgs(args);
  if (!profile.businessName) {
    return { status: "error" as const, error: "businessName is required" };
  }
  return {
    status: "recorded" as const,
    ...profile,
    discoveryComplete: isDiscoveryComplete(profile),
  };
}

async function startOutreach(args: Record<string, unknown>) {
  const businessName = asString(args.businessName);
  if (!businessName) {
    return { status: "error" as const, error: "businessName is required" };
  }

  const rawChannels = Array.isArray(args.channels) ? args.channels : undefined;
  const channels: OutreachChannel[] =
    rawChannels?.filter(
      (c): c is OutreachChannel => c === "email" || c === "whatsapp",
    ) ?? [];

  const attempts = await runOutreachBatch(
    businessName,
    channels.length ? channels : ["email"],
  );

  return {
    status: "completed" as const,
    total: attempts.length,
    sent: attempts.filter((a) => a.status === "sent").length,
    failed: attempts.filter((a) => a.status === "failed").length,
    skipped: attempts.filter((a) => a.status === "skipped").length,
  };
}

async function createLeadSheet(args: Record<string, unknown>) {
  const profile = normalizeBusinessProfileArgs(args);
  const result = await createLeadSheetForRequester(profile);
  return { ...result, attachmentPolicy: "Spreadsheet emailed only to the requester-provided contactEmail." };
}

async function matureLead(args: Record<string, unknown>) {
  const businessName = asString(args.businessName);
  const serviceNiche = asString(args.serviceNiche);
  const leadName = asString(args.leadName);
  if (!businessName || !serviceNiche || !leadName) {
    return { status: "error" as const, error: "businessName, serviceNiche and leadName are required" };
  }
  return researchLeadForMaturation({
    runId: randomUUID(),
    businessName,
    serviceNiche,
    targetLocation: asString(args.targetLocation),
    leadName,
    leadUrl: asString(args.leadUrl),
    leadDomain: asString(args.leadDomain),
    leadIndustry: asString(args.leadIndustry),
  });
}

const HANDLERS: Record<
  string,
  (args: Record<string, unknown>) => Promise<unknown>
> = {
  capture_lead: captureLead,
  book_appointment: bookAppointment,
  register_business: registerBusiness,
  start_outreach: startOutreach,
  create_lead_sheet: createLeadSheet,
  mature_lead: matureLead,
};

export async function executeToolCalls(
  toolCalls: ToolCall[],
): Promise<ToolResult[]> {
  return Promise.all(
    toolCalls.map(async (call) => {
      const handler = HANDLERS[call.name];
      if (!handler) {
        return {
          toolCallId: call.id,
          name: call.name,
          result: { error: `Unknown tool: ${call.name}` },
        };
      }
      try {
        const result = await handler(call.arguments);
        return { toolCallId: call.id, name: call.name, result };
      } catch (error) {
        console.error(`[crm] ${call.name} failed:`, error);
        return {
          toolCallId: call.id,
          name: call.name,
          result: {
            error: error instanceof Error ? error.message : String(error),
          },
        };
      }
    }),
  );
}
