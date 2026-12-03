import { ApiError, createApiClient } from "./client";
import { apiUrl, type TokenSet } from "./config";

/** refresh ที่กำลังทำอยู่ ต่อ refresh token — หลาย request พร้อมกัน (เช่น prefetch หลายลิงก์) ใช้ผลเดียวกัน ไม่หมุน token ซ้ำ */
const inflight = new Map<string, Promise<TokenSet | null>>();

/**
 * ขอ token ชุดใหม่ด้วย refresh token
 * - null = backend ปฏิเสธ (4xx) → ต้อง login ใหม่
 * - throw = backend ล่ม / network (5xx, timeout) → อย่า logout ผู้ใช้ ปล่อยให้หน้าแสดง error แล้วลองใหม่ทีหลัง
 * ไม่ใช่ server-only เพราะ proxy.ts เรียก (proxy ไม่ได้รันใน react-server) แต่ใช้ได้เฉพาะฝั่ง server (อ่าน API_URL)
 */
export function refreshTokens(refreshToken: string): Promise<TokenSet | null> {
  let pending = inflight.get(refreshToken);
  if (!pending) {
    pending = createApiClient({ baseUrl: apiUrl, timeoutMs: 10_000 })<TokenSet>("/auth/refresh", {
      method: "POST",
      json: { refreshToken },
    })
      .catch((err) => {
        if (err instanceof ApiError && err.status < 500) return null;
        console.warn("[auth] refresh unavailable:", err instanceof Error ? err.message : err);
        throw err;
      })
      .finally(() => setTimeout(() => inflight.delete(refreshToken), 5_000));
    inflight.set(refreshToken, pending);
  }
  return pending;
}
