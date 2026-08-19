import { google } from "googleapis";

/**
 * Sheet schema (row 1 should be this header, in this order):
 * timestamp | type | name | contact | interest | preferredTime | sourcePage
 */
export type LeadRow = {
  timestamp: string;
  type: "lead" | "appointment";
  name?: string;
  contact: string;
  interest?: string;
  preferredTime?: string;
  sourcePage?: string;
};

const SHEET_TAB_NAME = process.env.GOOGLE_SHEET_TAB_NAME || "Leads";

export function isSheetsConfigured(): boolean {
  return !!(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
    process.env.GOOGLE_PRIVATE_KEY &&
    process.env.GOOGLE_SHEET_ID
  );
}

function getAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  // Service account keys are stored with literal "\n" sequences in env
  // vars (real newlines break most .env / dashboard env-var UIs).
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !privateKey) {
    throw new Error(
      "Google Sheets credentials are not configured (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY)",
    );
  }
  return new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
}

function toRowValues(row: LeadRow): string[] {
  return [
    row.timestamp,
    row.type,
    row.name ?? "",
    row.contact,
    row.interest ?? "",
    row.preferredTime ?? "",
    row.sourcePage ?? "",
  ];
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < attempts - 1) {
        const delayMs = 500 * 2 ** attempt; // 500ms, 1s, 2s
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  throw lastError;
}

export async function appendLeadRow(row: LeadRow): Promise<void> {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  if (!sheetId) {
    throw new Error("GOOGLE_SHEET_ID is not set");
  }

  const sheets = google.sheets({ version: "v4", auth: getAuth() });

  await withRetry(() =>
    sheets.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: `${SHEET_TAB_NAME}!A:G`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: [toRowValues(row)] },
    }),
  );
}
