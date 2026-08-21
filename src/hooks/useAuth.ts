"use client";

import { useCallback, useEffect, useState } from "react";

const USER_KEY = "sweet-leads-bot:auth-user";

export type AuthUser = {
  fullName: string;
  email: string;
  businessName?: string;
};

export type SignupFields = {
  fullName: string;
  email: string;
  password: string;
  businessName: string;
  businessNiche: string;
};

function loadUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.email === "string" ? parsed : null;
  } catch {
    return null;
  }
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(loadUser());
  }, []);

  // Best-effort logout tracking when the visitor closes the tab or
  // navigates away without clicking "Sign out". A plain fetch() inside
  // beforeunload isn't reliably completed before the browser tears the
  // page down — sendBeacon is purpose-built for this (fire-and-forget,
  // survives unload). /api/auth/logout reads the sessionId from the
  // httpOnly cookie, which sendBeacon still sends automatically since
  // it's a same-origin request.
  useEffect(() => {
    if (!user) return;
    const handleUnload = () => {
      navigator.sendBeacon("/api/auth/logout");
    };
    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, [user]);

  const login = useCallback(async (email: string, password: string) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Login failed.");
      setUser(json.user);
      localStorage.setItem(USER_KEY, JSON.stringify(json.user));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const signup = useCallback(
    async (fields: SignupFields) => {
      setIsSubmitting(true);
      setError(null);
      try {
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(fields),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Signup failed.");
        // Signup doesn't itself start a session — log straight in for a
        // smooth "one form, then you're in" flow.
        return await login(fields.email, fields.password);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Signup failed.");
        setIsSubmitting(false);
        return false;
      }
    },
    [login],
  );

  const logout = useCallback(async () => {
    setUser(null);
    localStorage.removeItem(USER_KEY);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Best-effort — the client-side sign-out already happened above.
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { user, error, isSubmitting, login, signup, logout, clearError };
}
