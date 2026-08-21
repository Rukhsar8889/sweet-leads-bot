import { cookies } from "next/headers";
import { endUserSession } from "@/lib/google-sheets";
import { SESSION_COOKIE } from "@/lib/auth/session";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Reads the sessionId strictly from the httpOnly cookie, never from the
 * request body — that's what lets this same endpoint serve both an
 * explicit "Sign out" click (fetch, with a body) and the tab-close beacon
 * (navigator.sendBeacon, which sends no custom body/headers but still
 * carries same-origin cookies automatically).
 */
export async function POST() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value;

  cookieStore.delete(SESSION_COOKIE);

  if (sessionId) {
    try {
      await endUserSession(sessionId);
    } catch (error) {
      console.error("[auth] logout session-log failed:", error);
    }
  }

  return Response.json({ status: "ok" });
}
