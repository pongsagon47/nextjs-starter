import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { signToken, verifyToken } from "./token";

export const SESSION_COOKIE = "session";
/** session อยู่ได้ 12 ชั่วโมง */
const MAX_AGE_SECONDS = 12 * 60 * 60;

export async function createSessionCookie(userId: number) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  (await cookies()).set(SESSION_COOKIE, signToken({ sub: userId, kind: "user", exp }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

/** อ่าน user id จาก cookie (ตรวจแค่ลายเซ็น/หมดอายุ — ตัวตนใน DB ตรวจที่ features/auth/session.ts) */
export async function readSessionCookie(): Promise<number | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // cacheComponents: Date.now() หลังอ่าน cookies() ยังถูกมองว่าเป็น prerender → ประกาศว่าเป็น request-time ก่อน
  await connection();
  return verifyToken(token, "user")?.sub ?? null;
}

export async function deleteSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}
