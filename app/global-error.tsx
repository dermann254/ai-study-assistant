"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app/global-error] Uncaught error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h2 className="font-display text-2xl uppercase">Something went wrong</h2>
        <p className="max-w-md text-sm">{error.message || "An unexpected error occurred."}</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={reset}>
          Try again
        </button>
      </body>
    </html>
  );
}
