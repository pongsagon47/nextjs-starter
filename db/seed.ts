/**
 * ข้อมูลตัวอย่างสำหรับ dev — รัน: pnpm db:seed (ข้ามถ้ามีผู้ใช้อยู่แล้ว)
 * login ทดสอบ: admin / Admin@1234
 */
import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { hashPassword } from "../lib/auth/password";
import { DB_TIMEZONE, getDbCredentials, SET_SESSION_TIMEZONE } from "./config";
import * as schema from "./schema";

if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  // สคริปต์นอก Next ใช้ db/index.ts ไม่ได้ (import "server-only") → สร้าง connection เอง
  const connection = await mysql.createConnection({ ...getDbCredentials(), timezone: DB_TIMEZONE });
  await connection.query(SET_SESSION_TIMEZONE);
  const db = drizzle(connection, { schema, mode: "default", casing: "snake_case" });

  const existing = await db.select({ id: schema.user.id }).from(schema.user).limit(1);
  if (existing.length > 0) {
    console.log("มีข้อมูลอยู่แล้ว — ข้าม seed");
    await connection.end();
    return;
  }

  const [{ id: userId }] = await db
    .insert(schema.user)
    .values({ username: "admin", name: "ผู้ดูแลระบบ", passwordHash: await hashPassword("Admin@1234") })
    .$returningId();

  await db.insert(schema.item).values([
    { name: "รายการตัวอย่าง 1", note: "สร้างจาก seed", status: "active", createdById: userId },
    { name: "รายการตัวอย่าง 2", status: "draft", createdById: userId },
    { name: "รายการตัวอย่าง 3", status: "archived", createdById: userId },
  ]);

  console.log("seed เสร็จ — login: admin / Admin@1234");
  await connection.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
