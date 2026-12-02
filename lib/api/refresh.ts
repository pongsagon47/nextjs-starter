import { createApiClient } from "./client";
import { apiUrl, type TokenSet } from "./config";

/** refresh ที่กำลังทำอยู่ ต่อ refresh token — หลาย request พร้อมกัน (เช่น prefetch หลายลิงก์) ใช้ผลเดียวกัน ไม่หมุน token ซ้ำ */
const inflight = new Map<string, Promise<TokenSet | null>>();

/**
 * ขอ token ชุดใหม่ด้วย refresh token — null = ใช้ไม่ได้แล้ว (ต้อง login ใหม่)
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
        console.warn("[auth] refresh failed:", err instanceof Error ? err.message : err);
        return null;
      })
      .finally(() => setTimeout(() => inflight.delete(refreshToken), 5_000));
    inflight.set(refreshToken, pending);
  }
  return pending;
}
