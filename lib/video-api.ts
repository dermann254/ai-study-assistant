import { NextResponse } from "next/server";
export const VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;
export const LANGUAGES: Record<string, string> = { de: "German", fr: "French", es: "Spanish", it: "Italian", pt: "Portuguese", ja: "Japanese", ar: "Arabic" };
export const LEVELS = /^(A[12]|B[12]|C[12]|N[1-5])$/;
export function apiError(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ...extra, error: { code, message } }, { status });
}
export function languageValid(value: string) { return Object.hasOwn(LANGUAGES, value); }
export async function deadline<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("UPSTREAM_TIMEOUT")), ms); })]); }
  finally { if (timer) clearTimeout(timer); }
}
