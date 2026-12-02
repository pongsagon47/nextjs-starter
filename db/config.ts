import { readFileSync } from "node:fs";

/**
 * DB เก็บเวลาเป็น UTC — แสดงผลเป็นเวลาไทยที่ชั้น UI (lib/format.ts)
 * - Drizzle อ่าน/เขียน DATETIME เป็น UTC เสมอ (ส่งเป็น string แล้วต่อท้าย "Z") ไม่สนค่า timezone ของ mysql2
 * - ทุก connection จึงตั้ง session time_zone เป็น UTC ให้ default CURRENT_TIMESTAMP(3) ตรงกับค่าที่ Drizzle เขียน
 *   ถ้าตั้งเป็น "+07:00" ค่า default จะเป็นเวลาไทย แต่ Drizzle อ่านเป็น UTC → เวลาเพี้ยน 7 ชั่วโมง
 * - mysql2 ใช้ค่าเดียวกันกับ raw query (db.execute) ให้ได้ผลตรงกับ Drizzle
 */
export const DB_TIMEZONE = "+00:00";
export const SET_SESSION_TIMEZONE = `SET time_zone = '${DB_TIMEZONE}'`;

/** subset ที่ทั้ง mysql2 และ drizzle-kit รับได้ */
type SslOptions = {
  ca?: string;
  cert?: string;
  key?: string;
  rejectUnauthorized: boolean;
};

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

function readSsl(): SslOptions | undefined {
  const { DB_SSL_CA, DB_SSL_CERT, DB_SSL_KEY, DB_SSL_VERIFY } = process.env;
  if (!DB_SSL_CA && !DB_SSL_CERT && !DB_SSL_KEY) return undefined;
  return {
    ca: DB_SSL_CA ? readFileSync(DB_SSL_CA, "utf8") : undefined,
    cert: DB_SSL_CERT ? readFileSync(DB_SSL_CERT, "utf8") : undefined,
    key: DB_SSL_KEY ? readFileSync(DB_SSL_KEY, "utf8") : undefined,
    // false = ไม่ตรวจ hostname ของ cert (เช่น cert ออกให้ host ใน docker แต่ต่อผ่าน 127.0.0.1)
    rejectUnauthorized: DB_SSL_VERIFY === "true",
  };
}

/** connection options ที่ใช้ร่วมกันระหว่างแอป (mysql2) และ drizzle-kit */
export function getDbCredentials() {
  return {
    host: required("DB_HOST"),
    port: Number(process.env.DB_PORT ?? 3306),
    user: required("DB_USER"),
    password: required("DB_PASSWORD"),
    database: required("DB_NAME"),
    ssl: readSsl(),
  };
}
