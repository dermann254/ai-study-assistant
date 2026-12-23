import { getNeonSql } from "@/lib/supabase";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");

let sql: ReturnType<typeof getNeonSql> | null = null;

/** Returns the Neon SQL tagged-template function. Throws if DATABASE_URL is missing. */
export function getDb(): ReturnType<typeof getNeonSql> {
  if (!sql) {
    sql = getNeonSql();
  }
  return sql;
}

export function isDbConfigured(): boolean {
  return !!process.env.DATABASE_URL;
}

// Test-only: re-exported so tests can import the mock store type. Runtime value is null.
export const __store: any = null;

/** Execute a raw SQL statement (CREATE TABLE, etc.) */
export async function dbRaw(sqlText: string): Promise<void> {
  const s = getDb();
  await s.query(sqlText, []);
}


/** Validate a SQL identifier (table/column name) to prevent injection. */
function safeIdent(name: string): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
    throw new Error(`Unsafe identifier: ${name}`);
  }
  return `"${name}"`;
}

/**
 * Execute a raw SQL string with $1, $2, ... placeholders using Neon's query API.
 */
async function query<T = any>(template: string, params: any[] = []): Promise<T[]> {
  const s = getDb();
  const result = await s.query(template, params);
  return (result as unknown as T[]);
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
/* Helpers that execute raw SQL via Neon                              */
/* ------------------------------------------------------------------ */

/** Insert a row and return the inserted record. */
export async function dbInsert<T = any>(table: string, data: any): Promise<T> {
  const safeTable = safeIdent(table);
  const columns = Object.keys(data);
  const values = Object.values(data);
  const safeColumns = columns.map((c) => safeIdent(c)).join(", ");
  const placeholders = values.map((_, i) => `$${i + 1}`).join(", ");
  const returning = columns.map((c) => safeIdent(c)).join(", ");
  const template = `INSERT INTO ${safeTable} (${safeColumns}) VALUES (${placeholders}) RETURNING ${returning}`;
  const rows = await query<T>(template, values);
  return rows[0];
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
  const safeTable = safeIdent(table);
  const safeFilter1 = safeIdent(filter1);
  const setParts: string[] = [];
  const params: any[] = [];
  let paramIndex = 1;

  for (const [key, value] of Object.entries(data)) {
    setParts.push(`${safeIdent(key)} = $${paramIndex}`);
    params.push(value);
    paramIndex += 1;
  }

  let template = `UPDATE ${safeTable} SET ${setParts.join(", ")} WHERE ${safeFilter1} = $${paramIndex}`;
  params.push(filterValue1);
  paramIndex += 1;

  if (filter2 !== undefined) {
    const safeFilter2 = safeIdent(filter2);
    template += ` AND ${safeFilter2} = $${paramIndex}`;
    params.push(filterValue2);
    paramIndex += 1;
  }

  const returning = Object.keys(data).map((c) => safeIdent(c)).join(", ");
  template += ` RETURNING ${returning}`;

  const rows = await query<T>(template, params);
  return rows[0] ?? null;
}

/** Select rows, optionally filtered by up to two filter=filterValue conditions. */
export async function dbSelect<T = any>(
  table: string,
  columns: string,
  filter?: string,
  filterValue?: any,
  filter2?: string,
  filterValue2?: any,
  orderBy?: { column: string; ascending?: boolean },
  limit?: number,
): Promise<T[]> {
  const safeTable = safeIdent(table);
  const safeColumns = columns.trim() === "*" ? "*" : columns.split(",").map((c) => safeIdent(c.trim())).join(", ");
  const params: any[] = [];
  let template = `SELECT ${safeColumns} FROM ${safeTable}`;
  let paramIndex = 1;

  const conditions: string[] = [];
  if (filter !== undefined) {
    conditions.push(`${safeIdent(filter)} = $${paramIndex}`);
    params.push(filterValue);
    paramIndex += 1;
  }
  if (filter2 !== undefined) {
    conditions.push(`${safeIdent(filter2)} = $${paramIndex}`);
    params.push(filterValue2);
    paramIndex += 1;
  }
  if (conditions.length > 0) {
    template += ` WHERE ${conditions.join(" AND ")}`;
  }

  if (orderBy) {
    const safeCol = safeIdent(orderBy.column);
    template += ` ORDER BY ${safeCol} ${orderBy.ascending === false ? "DESC" : "ASC"}`;
  }

  if (limit !== undefined) {
    template += ` LIMIT $${paramIndex}`;
    params.push(limit);
    paramIndex += 1;
  }

  return query<T>(template, params);
}

/** Select a single row, optionally filtered by up to two filter=filterValue conditions. */
export async function dbSelectOne<T = any>(
  table: string,
  columns: string,
  filter?: string,
  filterValue?: any,
  filter2?: string,
  filterValue2?: any,
): Promise<T | null> {
  const safeTable = safeIdent(table);
  const safeColumns = columns.trim() === "*" ? "*" : columns.split(",").map((c) => safeIdent(c.trim())).join(", ");
  const params: any[] = [];
  let template = `SELECT ${safeColumns} FROM ${safeTable}`;
  let paramIndex = 1;

  const conditions: string[] = [];
  if (filter !== undefined) {
    conditions.push(`${safeIdent(filter)} = $${paramIndex}`);
    params.push(filterValue);
    paramIndex += 1;
  }
  if (filter2 !== undefined) {
    conditions.push(`${safeIdent(filter2)} = $${paramIndex}`);
    params.push(filterValue2);
    paramIndex += 1;
  }
  if (conditions.length > 0) {
    template += ` WHERE ${conditions.join(" AND ")}`;
  }

  template += ` LIMIT 1`;
  const rows = await query<T>(template, params);
  return rows[0] ?? null;
}

/** Select rows with multiple WHERE conditions. conditions is an array of [column, value] pairs. */
export async function dbSelectWhere<T = any>(
  table: string,
  columns: string,
  conditions: [string, any][],
  orderBy?: { column: string; ascending?: boolean },
  limit?: number,
): Promise<T[]> {
  if (conditions.length === 0) {
    return dbSelect<T>(table, columns, undefined, undefined, undefined, undefined, orderBy, limit);
  }
  const safeTable = safeIdent(table);
  const safeColumns = columns.trim() === "*" ? "*" : columns.split(",").map((c) => safeIdent(c.trim())).join(", ");
  const params: any[] = [];
  const safeClauses = conditions.map(([col]) => safeIdent(col));
  let template = `SELECT ${safeColumns} FROM ${safeTable} WHERE ${safeClauses.map((_, i) => `${safeClauses[i]} = $${i + 1}`).join(" AND ")}`;
  conditions.forEach(([, val], i) => {
    params.push(val);
  });

  if (orderBy) {
    const safeCol = safeIdent(orderBy.column);
    template += ` ORDER BY ${safeCol} ${orderBy.ascending === false ? "DESC" : "ASC"}`;
  }

  if (limit !== undefined) {
    template += ` LIMIT $${conditions.length + 1}`;
    params.push(limit);
  }

  return query<T>(template, params);
}

/** Select rows where filter IN (value1, value2, ...). */
export async function dbSelectIn<T = any>(
  table: string,
  columns: string,
  filter: string,
  filterValues: any[],
): Promise<T[]> {
  if (filterValues.length === 0) return [];
  const safeTable = safeIdent(table);
  const safeColumns = columns.trim() === "*" ? "*" : columns.split(",").map((c) => safeIdent(c.trim())).join(", ");
  const safeFilter = safeIdent(filter);
  const placeholders = filterValues.map((_, i) => `$${i + 1}`).join(", ");
  const template = `SELECT ${safeColumns} FROM ${safeTable} WHERE ${safeFilter} IN (${placeholders})`;
  return query<T>(template, filterValues);
}

/** Delete rows matching filter(s). */
export async function dbDelete(
  table: string,
  filter1: string,
  filterValue1: any,
  filter2?: string,
  filterValue2?: any,
): Promise<void> {
  const safeTable = safeIdent(table);
  const safeFilter1 = safeIdent(filter1);
  const params: any[] = [filterValue1];

  let template = `DELETE FROM ${safeTable} WHERE ${safeFilter1} = $1`;
  let paramIndex = 2;

  if (filter2 !== undefined) {
    const safeFilter2 = safeIdent(filter2);
    template += ` AND ${safeFilter2} = $${paramIndex}`;
    params.push(filterValue2);
    paramIndex += 1;
  }

  await query(template, params);
}

/** Upsert (insert or replace) a row. */
export async function dbUpsert<T = any>(table: string, data: any): Promise<T> {
  const safeTable = safeIdent(table);
  const columns = Object.keys(data);
  const values = Object.values(data);
  const safeColumns = columns.map((c) => safeIdent(c)).join(", ");
  const placeholders = values.map((_, i) => `$${i + 1}`).join(", ");
  const conflictTarget = safeIdent(columns[0]);
  const updateSet = columns
    .map((c, i) => `${safeIdent(c)} = EXCLUDED.${safeIdent(c)}`)
    .join(", ");
  const returning = columns.map((c) => safeIdent(c)).join(", ");
  const template = `
    INSERT INTO ${safeTable} (${safeColumns}) VALUES (${placeholders})
    ON CONFLICT (${conflictTarget}) DO UPDATE SET ${updateSet}
    RETURNING ${returning}
  `;
  const rows = await query<T>(template, values);
  return rows[0];
}

/** Count rows in a table, optionally filtered. */
export async function dbCount(table: string, filter?: string, filterValue?: any): Promise<number> {
  const safeTable = safeIdent(table);
  const params: any[] = [];
  let template = `SELECT COUNT(*) FROM ${safeTable}`;
  let paramIndex = 1;

  if (filter !== undefined) {
    const safeFilter = safeIdent(filter);
    template += ` WHERE ${safeFilter} = $${paramIndex}`;
    params.push(filterValue);
    paramIndex += 1;
  }

  const rows = await query<{ count: string }>(template, params);
  return parseInt(rows[0]?.count ?? "0", 10);
}
