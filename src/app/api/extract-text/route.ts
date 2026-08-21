import type { NextRequest } from "next/server";
import { PDFParse } from "pdf-parse";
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

    if (isSupportedText(filename, mimeType)) {
      const decoded = Buffer.from(data, "base64").toString("utf-8");
      const { text, truncated } = truncate(decoded.trim());
      return Response.json({ text, truncated });
    }

    return Response.json(
      {
        error:
          "Unsupported file type. Try a text, code, or PDF file.",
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
