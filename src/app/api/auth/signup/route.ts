import type { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { checkRateLimit } from "@/lib/ai/guardrails";
import { createAuthUser, findAuthUserByEmail } from "@/lib/google-sheets";

export const runtime = "nodejs";
export const maxDuration = 30;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 12;

function asStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`auth-signup:${ip}`)) {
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

  const b = (body ?? {}) as Record<string, unknown>;
  const fullName = asStr(b.fullName);
  const email = asStr(b.email).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  const businessName = asStr(b.businessName);
  const businessNiche = asStr(b.businessNiche);

  if (!fullName || !email || !password) {
    return Response.json(
      { error: "Full name, email, and password are required." },
      { status: 400 },
    );
  }
  if (!EMAIL_RE.test(email)) {
    return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 8) {
    return Response.json(
      { error: "Password must be at least 8 characters." },
      { status: 400 },
    );
  }

  try {
    const existing = await findAuthUserByEmail(email);
    if (existing) {
      return Response.json(
        { error: "An account with that email already exists." },
        { status: 409 },
      );
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await createAuthUser(fullName, email, passwordHash, businessName, businessNiche);

    return Response.json({
      status: "created",
      user: { fullName, email, businessName },
    });
  } catch (error) {
    console.error("[auth] signup failed:", error);
    return Response.json(
      { error: "Signup failed. Please try again." },
      { status: 502 },
    );
  }
}
