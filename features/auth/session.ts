import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { user } from "@/db/schema";
import { readSessionCookie } from "@/lib/auth/session-cookie";

export type Session = { userId: number; username: string; name: string };

/**
 * ตรวจ session จริง: cookie ถูกต้อง + ผู้ใช้ยังอยู่ใน DB — ไม่ผ่าน → หน้า login
 * เรียกจาก page / server component / action ทุกตัวที่แตะข้อมูล (ไม่เรียกจาก layout เพราะ layout ไม่ render ใหม่ตอนเปลี่ยนหน้า)
 * ห่อด้วย cache: เรียกหลายที่ใน request เดียวกัน query DB ครั้งเดียว
 */
export const verifySession = cache(async (): Promise<Session> => {
  const userId = await readSessionCookie();
  if (!userId) redirect("/login");

  const [row] = await db
    .select({ userId: user.id, username: user.username, name: user.name })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!row) redirect("/login");
  return row;
});
