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
    console.error("[app/error] Uncaught error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <h2 className="font-display text-2xl uppercase text-[var(--text-primary)]">Something went wrong</h2>
      <p className="max-w-md text-sm text-[var(--text-secondary)]">
        {error.message || "An unexpected error occurred."}
      </p>
      <button type="button" className="btn btn-primary btn-sm" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
