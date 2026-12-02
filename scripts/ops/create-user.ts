/**
 * สร้างผู้ใช้ หรือรีเซ็ตรหัสผ่านถ้ามี username นี้แล้ว — ใช้บน env จริงแทน seed
 *
 * build: pnpm build:ops → dist/ops/create-user.cjs
 * รัน:   APP_USERNAME=admin APP_PASSWORD='…' APP_NAME='ผู้ดูแลระบบ' node ops/create-user.cjs
 * (ไม่ใช้ชื่อ USERNAME เพราะ Windows ตั้งตัวแปรนี้ไว้เป็นชื่อผู้ใช้เครื่องอยู่แล้ว)
 */
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { hashPassword } from "../../lib/auth/password";
import { DB_TIMEZONE, getDbCredentials, SET_SESSION_TIMEZONE } from "../../db/config";
import { user } from "../../db/schema";

if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const username = process.env.APP_USERNAME?.trim();
  const password = process.env.APP_PASSWORD ?? "";
  if (!username || password.length < 8) throw new Error("ต้องระบุ APP_USERNAME และ APP_PASSWORD (อย่างน้อย 8 ตัวอักษร)");

  const connection = await mysql.createConnection({ ...getDbCredentials(), timezone: DB_TIMEZONE });
  try {
    await connection.query(SET_SESSION_TIMEZONE);
    const db = drizzle(connection, { casing: "snake_case" });
    const passwordHash = await hashPassword(password);
    await db
      .insert(user)
      .values({ username, name: process.env.APP_NAME?.trim() || username, passwordHash })
      .onDuplicateKeyUpdate({ set: { passwordHash } });
    console.log(`[create-user] ${username} ready`);
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error("[create-user] FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
