import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { serverApi } from "@/lib/api/server";
import { can, type Permission } from "./domain";

export type Session = { userId: number; username: string; name: string; permissions: string[] };

/**
 * ข้อมูลผู้ใช้ปัจจุบันจาก backend (GET /auth/me) — token ใช้ไม่ได้ → serverApi พาไป /login เอง
 * ห่อด้วย cache: เรียกหลายที่ใน request เดียวกัน (page, user-menu) ถาม backend ครั้งเดียว
 *
 * โปรเจกต์แบบ API ไม่ต้องเรียกในทุกหน้า (backend ตรวจ token ทุก call อยู่แล้ว) — เรียกเมื่อ:
 * - ต้องใช้ข้อมูลผู้ใช้ (ชื่อ, id, สิทธิ์ที่ส่งลง component)
 * - หน้าแสดงเนื้อหาที่ต้อง login แต่ไม่ได้ดึงอะไรจาก backend (proxy ดูแค่ว่ามี cookie)
 * ไม่เรียกจาก layout — layout ไม่ render ใหม่ตอนเปลี่ยนหน้า
 *
 * อยากเลี่ยงการยิง /auth/me: ถอด claim จาก access token (JWT) แทน — ต้องตรวจลายเซ็นด้วย key ของ backend
 * เพราะผู้ใช้แก้ cookie ของตัวเองได้ · เปลี่ยนแค่ในฟังก์ชันนี้ หน้าไม่ต้องแก้
 */
export const verifySession = cache(async (): Promise<Session> => {
  const me = await serverApi<{ id: number; username: string; name: string; permissions: string[] }>("/auth/me");
  return { userId: me.id, username: me.username, name: me.name, permissions: me.permissions };
});

/** guard ของหน้าที่ต้องมีสิทธิ์เฉพาะ — ไม่มี → /forbidden · คืน session ไว้เช็คสิทธิ์ย่อยต่อ (canEdit) */
export async function requirePermission(code: Permission): Promise<Session> {
  const session = await verifySession();
  if (!can(session.permissions, code)) redirect("/forbidden");
  return session;
}
