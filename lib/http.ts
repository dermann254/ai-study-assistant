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
  return allowed.includes(origin);
}

export async function readJson(request: Request): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}
