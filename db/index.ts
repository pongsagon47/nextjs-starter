import "server-only";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { DB_TIMEZONE, getDbCredentials, SET_SESSION_TIMEZONE } from "./config";
import * as schema from "./schema";

function createDb() {
  const pool = mysql.createPool({
    ...getDbCredentials(),
    connectionLimit: 10,
    // ให้ DECIMAL กลับมาเป็น string (default) เพื่อไม่เสียความแม่นยำของเงิน
    timezone: DB_TIMEZONE,
  });
  // ไม่พึ่งค่า time_zone ของเซิร์ฟเวอร์ MySQL แต่ละ env (ดู db/config.ts)
  pool.on("connection", (conn) => {
    conn.query(SET_SESSION_TIMEZONE);
  });
  return drizzle(pool, { schema, mode: "default", casing: "snake_case" });
}

type DbInstance = ReturnType<typeof createDb>;

// กัน hot-reload ของ dev server สร้าง pool ใหม่ทุกครั้ง — เก็บไว้บน globalThis แยกตามโมดูล schema
// แก้ db/schema ระหว่าง dev แล้วโมดูล schema ถูกโหลดใหม่ → ใช้ instance ใหม่ (instance เดิมผูกกับ table object รุ่นเก่า
// ใช้กับ table รุ่นใหม่แล้ว query พัง) · ไม่ปิด pool เดิม เพราะโค้ดที่ยังถือ schema รุ่นเก่าอาจกำลังใช้อยู่
const globalForDb = globalThis as unknown as { appDbBySchema?: WeakMap<object, DbInstance> };

/**
 * สร้าง pool ตอนใช้งานครั้งแรก (ไม่ใช่ตอน import)
 * — next build โหลดโมดูลของ route ตอนเก็บ page data โดยไม่มี DB_* env (เช่นตอน build Docker image)
 */
function getDb(): DbInstance {
  const instances = (globalForDb.appDbBySchema ??= new WeakMap());
  let instance = instances.get(schema);
  if (!instance) {
    instance = createDb();
    instances.set(schema, instance);
  }
  return instance;
}

export const db = new Proxy({} as DbInstance, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
export type Db = DbInstance;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
