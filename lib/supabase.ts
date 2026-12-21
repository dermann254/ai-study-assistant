import { neon } from "@neondatabase/serverless";

let sqlFn: ReturnType<typeof neon> | null = null;

/** Returns a Neon SQL tagged-template function. Throws if DATABASE_URL is missing. */
export function getNeonSql(): ReturnType<typeof neon> {
  if (!sqlFn) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Neon not configured: DATABASE_URL is missing");
    sqlFn = neon(url);
  }
  return sqlFn;
}

export function isNeonConfigured(): boolean {
  return !!process.env.DATABASE_URL;
}
