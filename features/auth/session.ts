import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ApiError } from "@/lib/api/client";
import { serverApi } from "@/lib/api/server";

export type Session = { userId: number; username: string; name: string };

/**
 * ตรวจ session จริงโดยถาม backend (GET /auth/me) — token ใช้ไม่ได้ → หน้า login
 * เรียกจาก page / server component ที่แสดงข้อมูลของผู้ใช้ (ไม่เรียกจาก layout — layout ไม่ render ใหม่ตอนเปลี่ยนหน้า)
 * ห่อด้วย cache: เรียกหลายที่ใน request เดียวกัน ถาม backend ครั้งเดียว
 */
export const verifySession = cache(async (): Promise<Session> => {
  try {
    const me = await serverApi<{ id: number; username: string; name: string }>("/auth/me");
    return { userId: me.id, username: me.username, name: me.name };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect("/login");
    throw err;
  }
});
