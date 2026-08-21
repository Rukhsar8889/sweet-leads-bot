import type { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { checkRateLimit } from "@/lib/ai/guardrails";
import { findAuthUserByEmail, startUserSession } from "@/lib/google-sheets";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/session";

export const runtime = "nodejs";
export const maxDuration = 30;

// A syntactically valid bcrypt hash to compare against when the email
// doesn't match a real account — otherwise a nonexistent-email response
// returns measurably faster than a wrong-password one (no hash to compare
// against), a timing side-channel that lets an attacker enumerate which
// emails have accounts. Computed once per cold start; the password itself
// is never used for anything real.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-never-used", 12);

function asStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`auth-login:${ip}`)) {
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
  const email = asStr(b.email).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";

  if (!email || !password) {
    return Response.json(
      { error: "Email and password are required." },
      { status: 400 },
    );
  }

  try {
    const user = await findAuthUserByEmail(email);
    const isValid = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);

    if (!user || !isValid) {
      return Response.json(
        { error: "Invalid email or password." },
        { status: 401 },
      );
    }

    const sessionId = randomBytes(32).toString("hex");
    await startUserSession(sessionId, email, ip);

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return Response.json({
      status: "ok",
      user: {
        fullName: user.fullName,
        email: user.email,
        businessName: user.businessName,
      },
    });
  } catch (error) {
    console.error("[auth] login failed:", error);
    return Response.json(
      { error: "Login failed. Please try again." },
      { status: 502 },
    );
  }
}
