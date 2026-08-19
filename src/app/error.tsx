"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App-level error boundary caught:", error);
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <h1 className="font-heading text-2xl font-semibold text-foreground">
        Something went wrong
      </h1>
      <p className="max-w-sm font-body text-sm text-muted-foreground">
        The page hit an unexpected error. You can try again, or refresh.
      </p>
      <button
        onClick={reset}
        className="rounded-full bg-primary px-5 py-2 font-body text-sm font-medium text-on-primary transition-colors hover:opacity-90"
      >
        Try again
      </button>
    </div>
  );
}
