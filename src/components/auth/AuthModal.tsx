"use client";

import { useEffect, useRef, useState } from "react";
import { X, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

type Mode = "signin" | "signup";

type AuthModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-white placeholder-[#5a5a5f] outline-none transition-colors focus:border-[#fd4766]";

export function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const { login, signup, error, isSubmitting, clearError } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const firstFieldRef = useRef<HTMLInputElement>(null);

  const [signinEmail, setSigninEmail] = useState("");
  const [signinPassword, setSigninPassword] = useState("");

  const [fullName, setFullName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessNiche, setBusinessNiche] = useState("");

  useEffect(() => {
    if (isOpen) firstFieldRef.current?.focus();
  }, [isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const switchMode = (next: Mode) => {
    setMode(next);
    clearError();
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await login(signinEmail, signinPassword);
    if (ok) onClose();
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await signup({
      fullName,
      email: signupEmail,
      password: signupPassword,
      businessName,
      businessNiche,
    });
    if (ok) onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === "signin" ? "Sign in" : "Create an account"}
      className="fixed inset-0 z-[60] flex items-center justify-center px-4"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-[#151517]/95 p-6 shadow-2xl shadow-black/60 backdrop-blur-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex size-7 items-center justify-center rounded-full text-[#8a8a8f] transition-colors hover:bg-white/5 hover:text-white"
        >
          <X className="size-4" />
        </button>

        <div className="mb-6 flex gap-1 rounded-xl bg-white/[0.04] p-1">
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
              mode === "signin" ? "bg-[#fd4766] text-white" : "text-[#8a8a8f] hover:text-white"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
              mode === "signup" ? "bg-[#fd4766] text-white" : "text-[#8a8a8f] hover:text-white"
            }`}
          >
            Sign Up
          </button>
        </div>

        {mode === "signin" ? (
          <form onSubmit={handleSignIn} className="flex flex-col gap-3">
            <input
              ref={firstFieldRef}
              type="email"
              required
              placeholder="Email"
              autoComplete="email"
              value={signinEmail}
              onChange={(e) => setSigninEmail(e.target.value)}
              className={inputClass}
            />
            <input
              type="password"
              required
              placeholder="Password"
              autoComplete="current-password"
              value={signinPassword}
              onChange={(e) => setSigninPassword(e.target.value)}
              className={inputClass}
            />
            {error && (
              <p role="alert" className="text-xs text-red-400">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 flex items-center justify-center gap-2 rounded-xl bg-[#fd4766] py-2.5 text-sm font-medium text-white transition-colors hover:bg-black disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignUp} className="flex flex-col gap-3">
            <input
              ref={firstFieldRef}
              type="text"
              required
              placeholder="Full name"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
            />
            <input
              type="email"
              required
              placeholder="Email"
              autoComplete="email"
              value={signupEmail}
              onChange={(e) => setSignupEmail(e.target.value)}
              className={inputClass}
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Password (min. 8 characters)"
              autoComplete="new-password"
              value={signupPassword}
              onChange={(e) => setSignupPassword(e.target.value)}
              className={inputClass}
            />
            <input
              type="text"
              placeholder="Business name"
              autoComplete="organization"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className={inputClass}
            />
            <input
              type="text"
              placeholder="Business service / niche"
              value={businessNiche}
              onChange={(e) => setBusinessNiche(e.target.value)}
              className={inputClass}
            />
            {error && (
              <p role="alert" className="text-xs text-red-400">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 flex items-center justify-center gap-2 rounded-xl bg-[#fd4766] py-2.5 text-sm font-medium text-white transition-colors hover:bg-black disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Create account
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
