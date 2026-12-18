import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");

let supabase: SupabaseClient | null = null;

/** Returns the Supabase client. Throws if Supabase env vars are missing. */
export function getDb(): SupabaseClient {
  if (!supabase) {
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error("Supabase not configured");
    supabase = createClient(url, key, { auth: { persistSession: false } });
  }
  return supabase;
}

export function isDbConfigured(): boolean {
  return !!(
    (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)
  );
}

const IS_SERVERLESS = typeof process.env.VERCEL !== "undefined";

export function userMaterialsDir(userId: string): string {
  return IS_SERVERLESS ? path.join("/tmp", "user-materials", userId) : path.join(DATA_DIR, "users", userId, "materials");
}

export function ensureUserMaterialsDir(userId: string): string {
  const dir = userMaterialsDir(userId);
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    // Read-only filesystem on serverless; ignore.
  }
  return dir;
}

/* ------------------------------------------------------------------ */
/* Helpers that mimic the SQLite prepare().run()/get()/all() API       */
/* ------------------------------------------------------------------ */

/** Insert a row and return the inserted record. */
export async function dbInsert<T = any>(table: string, data: any): Promise<T> {
  const sb = getDb();
  const { data: result, error } = await sb.from(table).insert(data).select().single();
  if (error) throw error;
  return result as T;
}

/** Update rows matching filter(s). Returns the updated record. */
export async function dbUpdate<T = any>(
  table: string,
  data: any,
  filter1: string,
  filterValue1: any,
  filter2?: string,
  filterValue2?: any,
): Promise<T | null> {
  const sb = getDb();
  let qb = sb.from(table).update(data).eq(filter1, filterValue1);
  if (filter2 !== undefined) qb = qb.eq(filter2, filterValue2);
  const { data: result, error } = await qb.select().maybeSingle();
  if (error) throw error;
  return (result as T) ?? null;
}

/** Select rows, optionally filtered by filter=filterValue. */
export async function dbSelect<T = any>(
  table: string,
  columns: string,
  filter?: string,
  filterValue?: any,
): Promise<T[]> {
  const sb = getDb();
  let qb = sb.from(table).select(columns);
  if (filter !== undefined) qb = qb.eq(filter, filterValue);
  const { data, error } = await qb;
  if (error) throw error;
  return (data ?? []) as T[];
}

/** Select a single row, optionally filtered by filter=filterValue. */
export async function dbSelectOne<T = any>(
  table: string,
  columns: string,
  filter?: string,
  filterValue?: any,
): Promise<T | null> {
  const sb = getDb();
  let qb = sb.from(table).select(columns);
  if (filter !== undefined) qb = qb.eq(filter, filterValue);
  const { data, error } = await qb.maybeSingle();
  if (error) throw error;
  return (data as T) ?? null;
}

/** Delete rows matching filter(s). */
export async function dbDelete(
  table: string,
  filter1: string,
  filterValue1: any,
  filter2?: string,
  filterValue2?: any,
): Promise<void> {
  const sb = getDb();
  let qb = sb.from(table).delete().eq(filter1, filterValue1);
  if (filter2 !== undefined) qb = qb.eq(filter2, filterValue2);
  const { error } = await qb;
  if (error) throw error;
}

/** Upsert (insert or replace) a row. */
export async function dbUpsert<T = any>(table: string, data: any): Promise<T> {
  const sb = getDb();
  const { data: result, error } = await sb.from(table).upsert(data).select().single();
  if (error) throw error;
  return result as T;
}

/** Count rows in a table, optionally filtered. */
export async function dbCount(table: string, filter?: string, filterValue?: any): Promise<number> {
  const sb = getDb();
  let qb = sb.from(table).select("*", { count: "exact", head: true });
  if (filter !== undefined) qb = qb.eq(filter, filterValue);
  const { count, error } = await qb;
  if (error) throw error;
  return count ?? 0;
}
