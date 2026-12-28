import { neon } from "@neondatabase/serverless";
import { createClient } from "@supabase/supabase-js";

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

/** Supabase client for server-side operations (lazy initialization) */
let supabaseInstance: ReturnType<typeof createClient> | null = null;

export function getSupabase(): ReturnType<typeof createClient> {
  if (!supabaseInstance) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY ?? "";
    if (!url || !key) {
      throw new Error("Supabase not configured: NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is missing");
    }
    supabaseInstance = createClient(url, key);
  }
  return supabaseInstance;
}

/** Supabase client using service role key (bypasses RLS) */
let supabaseServiceRoleInstance: ReturnType<typeof createClient> | null = null;

export function getSupabaseServiceRole(): ReturnType<typeof createClient> {
  if (!supabaseServiceRoleInstance) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
    if (!url || !key) {
      throw new Error("Supabase service role not configured: SUPABASE_SERVICE_ROLE_KEY is missing");
    }
    supabaseServiceRoleInstance = createClient(url, key);
  }
  return supabaseServiceRoleInstance;
}

// Backwards-compatible export for sync-r2/route.ts
export const supabase = new Proxy({} as ReturnType<typeof createClient>, {
  get(_target, prop) {
    const client = getSupabase();
    return (client as any)[prop];
  },
});
