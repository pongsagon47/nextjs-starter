import { createApiClient } from "./client";

/**
 * client ฝั่ง browser (ใช้ใน hook.ts)
 * - proxy (ค่าเริ่มต้น): เรียก /api/backend/* ของ Next ซึ่งแนบ token จาก cookie ให้ — ไม่ต้องตั้ง CORS
 * - direct: เรียก backend ตรงพร้อม cookie (backend ต้องอ่าน token จาก cookie เอง, cookie อยู่บน parent domain, CORS อนุญาต credentials)
 */
const direct = process.env.NEXT_PUBLIC_API_MODE === "direct";

export const browserApi = createApiClient(
  direct ? { baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "", credentials: "include" } : { baseUrl: "/api/backend" },
);
