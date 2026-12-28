import { google } from 'googleapis';

const privateKey = process.env.GOOGLE_PRIVATE_KEY
  ? process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n')
  : undefined;

const auth = new google.auth.GoogleAuth({
  credentials: {
    client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    private_key: privateKey,
  },
  scopes: [
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/drive.file',
  ],
});

const sheets = google.sheets({ version: 'v4', auth });
const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID;

/**
 * These three primitives intentionally THROW on failure rather than
 * swallowing errors — callers decide the resilience policy. Chat-side
 * analytics logging (logChatCompletion etc.) is meant to be best-effort
 * and already wraps its calls in logSafely() at the call site in
 * app/api/chat/route.ts; auth needs the opposite (a failed write must
 * surface as a failed signup/login, not a silent no-op that reports
 * success), which is exactly what letting the error propagate gives it.
 */
export async function appendToSheet(tabName: string, values: (string | number)[]) {
  if (!SPREADSHEET_ID) throw new Error('GOOGLE_SHEET_ID is not set');

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `${tabName}!A:Z`,
    valueInputOption: 'RAW',
    requestBody: {
      values: [[new Date().toISOString(), ...values]],
    },
  });
}

/** Same as appendToSheet but without the automatic leading timestamp
 * column — for tabs (like UserSessions) whose own schema already has a
 * specific column for that, in a specific position. */
async function appendRawToSheet(tabName: string, values: (string | number)[]) {
  if (!SPREADSHEET_ID) throw new Error('GOOGLE_SHEET_ID is not set');

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `${tabName}!A:Z`,
    valueInputOption: 'RAW',
    requestBody: { values: [values] },
  });
}

/** Same as appendToSheet but writes N rows in one round-trip (one
 * values.append call) instead of one call per row — used when a single
 * pipeline run (prospecting, outreach) produces many rows at once. Each
 * row gets its own leading timestamp, same as appendToSheet. */
export async function appendRowsToSheet(
  tabName: string,
  rows: (string | number)[][],
): Promise<void> {
  if (!SPREADSHEET_ID) throw new Error('GOOGLE_SHEET_ID is not set');
  if (rows.length === 0) return;

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `${tabName}!A:Z`,
    valueInputOption: 'RAW',
    requestBody: {
      values: rows.map((row) => [new Date().toISOString(), ...row]),
    },
  });
}

/** Creates a named tab on first use and leaves an existing tab untouched. */
const ensuredTabs = new Set<string>();
export async function ensureSheetTab(tabName: string): Promise<void> {
  if (!SPREADSHEET_ID) throw new Error("GOOGLE_SHEET_ID is not set");
  if (ensuredTabs.has(tabName)) return;
  const metadata = await sheets.spreadsheets.get({
    spreadsheetId: SPREADSHEET_ID,
    fields: "sheets.properties.title",
  });
  const exists = metadata.data.sheets?.some((item) => item.properties?.title === tabName);
  if (!exists) {
    try {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: SPREADSHEET_ID,
        requestBody: { requests: [{ addSheet: { properties: { title: tabName } } }] },
      });
    } catch (error) {
      // A concurrent invocation may have created the tab after the read.
      const refreshed = await sheets.spreadsheets.get({
        spreadsheetId: SPREADSHEET_ID,
        fields: "sheets.properties.title",
      });
      if (!refreshed.data.sheets?.some((item) => item.properties?.title === tabName)) throw error;
    }
  }
  ensuredTabs.add(tabName);
}

export type PublicProspectForSheet = {
  platform: string;
  title: string;
  url: string;
  snippet: string;
  matchedQuery: string;
  discoveredAt: string;
};

/** Creates a per-request native Google Sheet and shares it read-only with
 * the requester. The central Prospects/LeadStages tabs remain the system log. */
export async function createProspectSpreadsheet(params: {
  businessName: string;
  requesterEmail: string;
  runId: string;
  prospects: PublicProspectForSheet[];
}): Promise<{ id: string; url: string }> {
  const response = await sheets.spreadsheets.create({
    requestBody: {
      properties: { title: `Sweet Leads — ${params.businessName} — ${params.runId.slice(0, 8)}` },
      sheets: [
        { properties: { title: 'Prospect Leads', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Run Notes' } },
      ],
    },
  });
  const id = response.data.spreadsheetId;
  if (!id) throw new Error('Google Sheets did not return a new spreadsheet ID');
  const rows = [
    ['Business', 'Source platform', 'Public result title', 'Public URL', 'Search evidence snippet', 'Matched query', 'Discovered at (UTC)', 'Qualification'],
    ...params.prospects.map((prospect) => [
      params.businessName,
      prospect.platform,
      prospect.title,
      prospect.url,
      prospect.snippet,
      prospect.matchedQuery,
      prospect.discoveredAt,
      'Unverified — review public site before outreach',
    ]),
  ];
  await sheets.spreadsheets.values.update({
    spreadsheetId: id,
    range: "'Prospect Leads'!A1:H" + rows.length,
    valueInputOption: 'RAW',
    requestBody: { values: rows },
  });
  await sheets.spreadsheets.values.update({
    spreadsheetId: id,
    range: "'Run Notes'!A1:B6",
    valueInputOption: 'RAW',
    requestBody: { values: [
      ['Run ID', params.runId],
      ['Business', params.businessName],
      ['Created (UTC)', new Date().toISOString()],
      ['Lead count', String(params.prospects.length)],
      ['Evidence policy', 'Search-result evidence only. Each lead requires human review of the official website and public business details.'],
      ['Outreach', 'No prospect was contacted by generating this sheet.'],
    ] },
  });
  const drive = google.drive({ version: 'v3', auth });
  await drive.permissions.create({
    fileId: id,
    sendNotificationEmail: false,
    requestBody: { type: 'user', role: 'reader', emailAddress: params.requesterEmail },
  });
  const url = response.data.spreadsheetUrl ?? `https://docs.google.com/spreadsheets/d/${id}/edit`;
  return { id, url };
}

/** Full-tab read — used for point lookups (find a user by email, find a
 * session row by id). Google Sheets has no query/index API, so any lookup
 * means reading the whole tab; fine at prototype scale, not something to
 * rely on once a tab has thousands of rows. */
export async function getSheetRows(tabName: string): Promise<string[][]> {
  if (!SPREADSHEET_ID) throw new Error('GOOGLE_SHEET_ID is not set');
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${tabName}!A:Z`,
  });
  return res.data.values ?? [];
}

/** Overwrites one full row in place — `rowNumber` is 1-indexed to match
 * Sheets' own row numbering (row 1 = the first row, header or not). Used
 * to fill in Logout Time / Session Duration on the row login created. */
export async function updateSheetRow(
  tabName: string,
  rowNumber: number,
  values: (string | number)[],
) {
  if (!SPREADSHEET_ID) throw new Error('GOOGLE_SHEET_ID is not set');
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${tabName}!A${rowNumber}:Z${rowNumber}`,
    valueInputOption: 'RAW',
    requestBody: { values: [values] },
  });
}

/** Every chat completion, tool call or not — for volume/quality analytics. */
export async function logChatCompletion(
  sessionId: string,
  userMessage: string,
  aiResponse: string,
  selectedModel: string,
) {
  await appendToSheet('ChatLogs', [sessionId, userMessage, aiResponse, selectedModel]);
}

/** Lead contact details extracted via the capture_lead tool call. */
export async function logExtractedLead(
  name: string,
  email: string,
  phone: string,
  company: string,
  intent: string,
) {
  await appendToSheet('Leads', [name, email, phone, company, intent]);
}

/** A business/client identified as using the bot for their own company. */
export async function logBotUser(
  userId: string,
  businessName: string,
  serviceNiche: string,
  domain: string,
) {
  await appendToSheet('Users', [userId, businessName, serviceNiche, domain]);
}

const PROSPECTS_TAB = 'Prospects';
const OUTREACH_TAB = 'Outreach';

/** Prospects columns: [Timestamp, BusinessName, Platform, Title, URL, Snippet, MatchedQuery] */
export async function appendProspectRows(
  businessName: string,
  prospects: Array<{
    platform: string;
    title: string;
    url: string;
    snippet: string;
    matchedQuery: string;
  }>,
): Promise<void> {
  await ensureSheetTab(PROSPECTS_TAB);
  await appendRowsToSheet(
    PROSPECTS_TAB,
    prospects.map((p) => [
      businessName,
      p.platform,
      p.title,
      p.url,
      p.snippet,
      p.matchedQuery,
    ]),
  );
}

export async function getProspectRows(businessName: string): Promise<string[][]> {
  const rows = await getSheetRows(PROSPECTS_TAB);
  // Columns: [Timestamp, BusinessName, Platform, Title, URL, Snippet, MatchedQuery]
  return rows.filter((r) => r[1] === businessName);
}

/** Outreach columns: [Timestamp, BusinessName, ProspectURL, Channel, Contact, Status, Error, MessagePreview] */
export async function appendOutreachRows(
  businessName: string,
  attempts: Array<{
    prospectUrl: string;
    channel: string;
    contact?: string;
    status: string;
    error?: string;
    messagePreview?: string;
  }>,
): Promise<void> {
  await appendRowsToSheet(
    OUTREACH_TAB,
    attempts.map((a) => [
      businessName,
      a.prospectUrl,
      a.channel,
      a.contact ?? '',
      a.status,
      a.error ?? '',
      a.messagePreview ?? '',
    ]),
  );
}

export async function getOutreachRows(businessName: string): Promise<string[][]> {
  const rows = await getSheetRows(OUTREACH_TAB);
  // Columns: [Timestamp, BusinessName, ProspectURL, ...]
  return rows.filter((r) => r[1] === businessName);
}

// --- Auth accounts -----------------------------------------------------
// Deliberately a separate "AuthUsers" tab, not "Users" — that tab already
// holds business registrations from the register_business tool call, with
// a different column shape. Mixing the two would corrupt both.
//
// AuthUsers columns:    [Timestamp, FullName, Email, PasswordHash, BusinessName, BusinessNiche]
// UserSessions columns: [Session ID, User ID, Email, Login Time, Logout Time,
//                        Session Duration (Minutes), IP Address / Country]
// — UserSessions already existed with this exact header (created ahead of
// this feature, apparently), which is why it uses appendRawToSheet: its
// own Login Time column takes the place of appendToSheet's automatic
// leading timestamp, not an addition to it.

const AUTH_USERS_TAB = 'AuthUsers';
const SESSIONS_TAB = 'UserSessions';

export type AuthUserRecord = {
  fullName: string;
  email: string;
  passwordHash: string;
  businessName: string;
  businessNiche: string;
};

export async function findAuthUserByEmail(
  email: string,
): Promise<AuthUserRecord | null> {
  const rows = await getSheetRows(AUTH_USERS_TAB);
  const normalized = email.trim().toLowerCase();
  const row = rows.find((r) => r[2]?.trim().toLowerCase() === normalized);
  if (!row) return null;
  return {
    fullName: row[1] ?? '',
    email: row[2] ?? '',
    passwordHash: row[3] ?? '',
    businessName: row[4] ?? '',
    businessNiche: row[5] ?? '',
  };
}

export async function createAuthUser(
  fullName: string,
  email: string,
  passwordHash: string,
  businessName: string,
  businessNiche: string,
) {
  await appendToSheet(AUTH_USERS_TAB, [
    fullName,
    email,
    passwordHash,
    businessName,
    businessNiche,
  ]);
}

export async function startUserSession(
  sessionId: string,
  email: string,
  ipAddress: string,
) {
  const loginTime = new Date().toISOString();
  // [Session ID, User ID, Email, Login Time, Logout Time, Duration, IP/Country]
  // No separate user-id concept in this system — email doubles as User ID.
  await appendRawToSheet(SESSIONS_TAB, [
    sessionId,
    email,
    email,
    loginTime,
    '',
    '',
    ipAddress,
  ]);
}

/** Finds the login row for `sessionId`, fills in Logout Time and Session
 * Duration, and returns the computed duration (minutes) — or null if no
 * matching open session was found (already logged out, or never existed). */
export async function endUserSession(sessionId: string): Promise<number | null> {
  const rows = await getSheetRows(SESSIONS_TAB);
  const rowIndex = rows.findIndex((r) => r[0] === sessionId);
  if (rowIndex === -1) return null;

  const row = rows[rowIndex];
  if (row[4]) return null; // already has a Logout Time — don't double-log

  const loginTime = row[3];
  const logoutTime = new Date();
  const durationMinutes = loginTime
    ? Math.max(0, Math.round((logoutTime.getTime() - new Date(loginTime).getTime()) / 60000))
    : 0;

  await updateSheetRow(SESSIONS_TAB, rowIndex + 1, [
    row[0] ?? '',
    row[1] ?? '',
    row[2] ?? '',
    row[3] ?? '',
    logoutTime.toISOString(),
    durationMinutes,
    row[6] ?? '',
  ]);

  return durationMinutes;
}
