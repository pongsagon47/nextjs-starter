import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, createApiClient, type ApiClient } from "./client";
import { inActionScope } from "./action-scope";
import { ACCESS_COOKIE, apiUrl } from "./config";

const client = createApiClient({
  // ฟังก์ชัน → อ่าน API_URL ตอนเรียกจริง ไม่ใช่ตอน import/prerender (build ใน Docker ไม่มี API_URL)
  baseUrl: apiUrl,
  getToken: async () => (await cookies()).get(ACCESS_COOKIE)?.value,
});

/**
 * client ฝั่ง server (Server Component, action) — ส่ง access token จาก cookie เป็น Bearer
 * จัดการสิทธิ์ที่เดียว หน้าไม่ต้องเขียนเอง:
 * - 401 → /login (token ใช้ไม่ได้และ proxy.ts refresh ไม่ได้)
 * - 403 ระหว่าง render หน้า → /forbidden · 403 ใน server action (runAction) → โยน ApiError ให้ runAction แสดงข้อความ (ไม่เปลี่ยนหน้า)
 */
export const serverApi: ApiClient = async (path, init) => {
  try {
    return await client(path, init);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect("/login");
    if (err instanceof ApiError && err.status === 403 && !inActionScope()) redirect("/forbidden");
    throw err;
  }
};
