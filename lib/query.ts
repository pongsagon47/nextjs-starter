import type { QueryClient, QueryFunction, QueryKey } from "@tanstack/react-query";
import { unstable_rethrow } from "next/navigation";

/**
 * ดึงข้อมูลบน server ลง QueryClient ก่อนส่งให้ client ผ่าน HydrationBoundary
 * แทน prefetchQuery (deprecated ตั้งแต่ TanStack 5.108) ด้วย query() + catch:
 * - error ทั่วไป: กลืนไว้ → query อยู่ในสถานะ error แล้ว client ลองใหม่เอง
 * - redirect / notFound ของ Next (เช่น serverApi เจอ 401 → /login): ต้องปล่อยผ่าน ไม่งั้นถูกกลืนไปด้วย
 * หน้าไม่ควร .catch() รอบการเรียก serverApi เอง — ใช้ฟังก์ชันนี้
 */
export function prefetch<T, K extends QueryKey>(queryClient: QueryClient, options: { queryKey: K; queryFn: QueryFunction<T, K> }) {
  return queryClient.query(options).then(
    () => undefined,
    (err: unknown) => unstable_rethrow(err),
  );
}
