import type { NextRequest } from "next/server";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import ExcelJS from "exceljs";
import { checkRateLimit } from "@/lib/ai/guardrails";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_BASE64_LENGTH = Math.ceil((MAX_FILE_BYTES * 4) / 3);
const MAX_EXTRACTED_CHARS = 20_000;

// Browsers frequently report an empty or generic mimeType for code/text
// files, so a filename-extension allowlist is the more reliable check —
// mimeType is only trusted for text/*, json, and pdf.
const TEXT_EXTENSIONS = new Set([
  "txt", "md", "mdx", "csv", "json", "yaml", "yml", "xml", "html", "css",
  "js", "jsx", "ts", "tsx", "py", "java", "c", "cpp", "h", "hpp", "cs",
  "go", "rb", "php", "sh", "sql", "log", "ini", "toml", "env",
]);

function isPdf(filename: string, mimeType: string): boolean {
  return mimeType === "application/pdf" || filename.toLowerCase().endsWith(".pdf");
}

// Legacy binary .doc (pre-2007 Word) has no reliable pure-JS parser and is
// deliberately not supported — only the modern .docx zip/XML format, which
// mammoth handles. Callers get a clear "unsupported" error, not a silent
// mis-parse, if a .doc file is uploaded.
function isDocx(filename: string, mimeType: string): boolean {
  return (
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    filename.toLowerCase().endsWith(".docx")
  );
}

// Same story as legacy .doc: exceljs (like every practical pure-JS option)
// only reads the modern .xlsx (OOXML) format, not the legacy 97-2003 binary
// .xls format — a .xls upload gets a clear "unsupported" error instead of
// a confusing parse failure.
function isSpreadsheet(filename: string, mimeType: string): boolean {
  return (
    mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    filename.toLowerCase().endsWith(".xlsx")
  );
}

function isSupportedText(filename: string, mimeType: string): boolean {
  if (mimeType.startsWith("text/") || mimeType === "application/json") {
    return true;
  }
  const ext = filename.split(".").pop()?.toLowerCase();
  return !!ext && TEXT_EXTENSIONS.has(ext);
}

function truncate(text: string): { text: string; truncated: boolean } {
  if (text.length <= MAX_EXTRACTED_CHARS) return { text, truncated: false };
  return { text: text.slice(0, MAX_EXTRACTED_CHARS), truncated: true };
}

/** Renders a workbook as plain text (one block per sheet, rows joined with
 * " | ") — compact enough to hand to the chat model as ordinary attached
 * text, same as the PDF/plain-text paths below. */
function workbookToText(workbook: ExcelJS.Workbook): string {
  const sheets: string[] = [];
  workbook.eachSheet((sheet) => {
    const lines: string[] = [`# ${sheet.name}`];
    sheet.eachRow((row) => {
      const cells = (row.values as unknown[]).slice(1).map((v) => {
        if (v === null || v === undefined) return "";
        if (typeof v === "object" && "text" in (v as Record<string, unknown>)) {
          return String((v as { text: unknown }).text);
        }
        return String(v);
      });
      lines.push(cells.join(" | "));
    });
    sheets.push(lines.join("\n"));
  });
  return sheets.join("\n\n");
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`extract:${ip}`)) {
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

  const { filename, mimeType, data } = (body ?? {}) as Record<string, unknown>;
  if (typeof filename !== "string" || !filename) {
    return Response.json({ error: "filename is required" }, { status: 400 });
  }
  if (typeof mimeType !== "string") {
    return Response.json({ error: "mimeType is required" }, { status: 400 });
  }
  if (typeof data !== "string" || !data) {
    return Response.json(
      { error: "data must be a base64 string" },
      { status: 400 },
    );
  }
  if (data.length > MAX_BASE64_LENGTH) {
    return Response.json(
      { error: "File exceeds the 5MB size limit" },
      { status: 400 },
    );
  }

  try {
    if (isPdf(filename, mimeType)) {
      const buffer = Buffer.from(data, "base64");
      const parser = new PDFParse({ data: buffer });
      try {
        const result = await parser.getText();
        const { text, truncated } = truncate(result.text.trim());
        return Response.json({ text, truncated });
      } finally {
        await parser.destroy();
      }
    }

    if (isDocx(filename, mimeType)) {
      const buffer = Buffer.from(data, "base64");
      const result = await mammoth.extractRawText({ buffer });
      const { text, truncated } = truncate(result.value.trim());
      return Response.json({ text, truncated });
    }

    if (isSpreadsheet(filename, mimeType)) {
      const buffer = Buffer.from(data, "base64");
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
      const { text, truncated } = truncate(workbookToText(workbook).trim());
      return Response.json({ text, truncated });
    }

    if (isSupportedText(filename, mimeType)) {
      const decoded = Buffer.from(data, "base64").toString("utf-8");
      const { text, truncated } = truncate(decoded.trim());
      return Response.json({ text, truncated });
    }

    const isLegacyOfficeFormat = /\.(doc|xls|ppt)$/i.test(filename);
    return Response.json(
      {
        error: isLegacyOfficeFormat
          ? "Legacy Office formats (.doc/.xls) aren't supported — please save as .docx/.xlsx or PDF and try again."
          : "Unsupported file type. Try a text, code, PDF, Word (.docx), or Excel (.xlsx) file.",
      },
      { status: 415 },
    );
  } catch (error) {
    console.error("[extract-text] failed:", error);
    return Response.json(
      { error: "Could not read that file." },
      { status: 502 },
    );
  }
}
