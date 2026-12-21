import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

// Load .env.local
const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      const value = match[2].trim().replace(/^"(.*)"$/, "$1");
      if (!process.env[key]) process.env[key] = value;
    }
  }
}

const migrationsDir = path.join(process.cwd(), "migrations");

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }
  const sql = neon(url);

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  console.log(`Found ${files.length} migration files.`);

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const content = fs.readFileSync(filePath, "utf-8");
    console.log(`Running ${file}...`);
    try {
      // Split by semicolons and run each statement
      const statements = content
        .split(";")
        .map((s) => s.trim())
        .filter((s) => {
          // Remove comment-only lines and check if there's actual SQL
          const lines = s.split("\n").filter((l) => !l.trim().startsWith("--"));
          const sql = lines.join("\n").trim();
          return sql.length > 0;
        })
        .map((s) => {
          // Strip comment lines from the statement
          return s
            .split("\n")
            .filter((l) => !l.trim().startsWith("--"))
            .join("\n")
            .trim();
        });
      for (const stmt of statements) {
        await sql.query(stmt, []);
      }
      console.log(`  ✓ ${file} applied.`);
    } catch (err) {
      console.error(`  ✗ ${file} failed:`, err.message);
      process.exit(1);
    }
  }

  console.log("All migrations applied successfully.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});