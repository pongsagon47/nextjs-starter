import "server-only";
import { cookies } from "next/headers";
import { createApiClient } from "./client";
import { ACCESS_COOKIE, apiUrl } from "./config";

/**
 * client ฝั่ง server: ส่ง access token จาก cookie เป็น Bearer
 * baseUrl เป็นฟังก์ชัน → อ่าน API_URL ตอนเรียกจริง ไม่ใช่ตอน import/prerender (build ใน Docker ไม่มี API_URL)
 * token หมดอายุ → proxy.ts refresh ให้ก่อน request ถึงหน้า/action อยู่แล้ว
 */
export const serverApi = createApiClient({
  baseUrl: apiUrl,
  getToken: async () => (await cookies()).get(ACCESS_COOKIE)?.value,
});
