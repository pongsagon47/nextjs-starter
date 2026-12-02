/**
 * รัน migration ใน db/migrations — ใช้ใน container (compose service "migrate" / k8s Job ก่อน rollout)
 * ใช้ migrator ของ drizzle-orm (แจ้ง error ชัดเจน ต่างจาก drizzle-kit migrate ที่บางครั้ง exit 1 เงียบๆ)
 *
 * build: pnpm build:ops → dist/ops/migrate.cjs (bundle รวม dependency แล้ว — image ไม่ต้องมี drizzle-kit)
 * รัน:   node ops/migrate.cjs   (อ่าน DB_* จาก environment หรือไฟล์ .env ที่ cwd · ต้องมี db/migrations ที่ cwd)
 */
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";
import { DB_TIMEZONE, getDbCredentials, SET_SESSION_TIMEZONE } from "../../db/config";

if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const migrationsFolder = process.env.MIGRATIONS_DIR ?? "db/migrations";
  const connection = await mysql.createConnection({ ...getDbCredentials(), timezone: DB_TIMEZONE });
  try {
    await connection.query(SET_SESSION_TIMEZONE);
    console.log(`[migrate] ${migrationsFolder} → ${process.env.DB_HOST}/${process.env.DB_NAME}`);
    await migrate(drizzle(connection), { migrationsFolder });
    console.log("[migrate] done");
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error("[migrate] FAILED:", err);
  process.exit(1);
});
