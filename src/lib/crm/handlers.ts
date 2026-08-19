import type { ToolCall, ToolResult } from "../ai/types";
import { appendLeadRow, isSheetsConfigured } from "./sheets";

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
  const contact = asString(args.contact);
  if (!contact) {
    return { status: "error" as const, error: "contact is required" };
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

const HANDLERS: Record<
  string,
  (args: Record<string, unknown>) => Promise<unknown>
> = {
  capture_lead: captureLead,
  book_appointment: bookAppointment,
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
