/** @type {import('@types/node').import('dotenv').DotenvConfigOptions} */
import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";

dotenv.config({ path: join(process.cwd(), ".env.local") });

const REQUIRED = ["NVIDIA_API_KEY", "DATABASE_URL"];
const missing = REQUIRED.filter((key) => !process.env[key]);

if (missing.length > 0) {
  console.error(`Missing required environment variables: ${missing.join(", ")}`);
  console.error(`Copy .env.example to .env.local and add your keys, then restart the dev server.`);
  process.exit(1);
}

console.log("Environment validation passed.");
