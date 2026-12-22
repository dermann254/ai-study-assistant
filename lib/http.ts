import { NextResponse } from "next/server";

export function apiError(status: number, code: string, message: string, retryable?: boolean) {
  return NextResponse.json(
    { error: { code, message, ...(typeof retryable === "boolean" ? { retryable } : {}) } },
    { status },
  );
}

/**
 * Optional cross-origin guard. When ALLOWED_ORIGIN is set (a comma-separated
 * list is allowed), browser requests from another origin are rejected.
 * Requests without an Origin header (curl, server jobs) pass.
 */
export function originAllowed(request: Request): boolean {
  const configured = process.env.ALLOWED_ORIGIN?.trim();
  if (!configured) return true;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const allowed = configured
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (allowed.includes(origin)) return true;
  // Allow same-origin requests so the app works on any deployment
  // (e.g. Vercel preview/production) without needing to add every
  // deployment URL to ALLOWED_ORIGIN.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host) {
    try {
      if (new URL(origin).hostname === host) return true;
    } catch {
      // ignore malformed origin
    }
  }
  return false;
}

export async function readJson(request: Request): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}
