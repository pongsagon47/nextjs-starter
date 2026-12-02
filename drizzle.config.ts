import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";
import { getDbCredentials } from "./db/config";

// drizzle-kit ไม่โหลด .env เอง (Next โหลดให้เฉพาะตอนรันแอป)
if (existsSync(".env")) process.loadEnvFile(".env");

// `generate` ไม่ต้องต่อ DB — ยอมให้ไม่มี env ได้ (เช่นบน CI)
const needsDb = !process.argv.includes("generate");

export default defineConfig({
  dialect: "mysql",
  schema: "./db/schema/index.ts",
  out: "./db/migrations",
  // TS ใช้ camelCase, DB ใช้ snake_case (ต้องตั้งให้ตรงกับ db/index.ts)
  casing: "snake_case",
  dbCredentials: needsDb ? getDbCredentials() : { host: "", database: "" },
  strict: true,
  verbose: true,
});
