"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api/client";

/**
 * QueryClient หนึ่งตัวต่อแท็บ
 * - 401 จาก /api/backend (session หมดและ refresh ไม่ได้) → /login · จัดการที่เดียวแทนทุก hook
 * - ไม่ retry error 4xx (ผลไม่เปลี่ยน) · staleTime > 0 กันการดึงซ้ำทันทีหลัง hydrate ข้อมูลจาก server
 */
export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [client] = useState(() => {
    const onError = (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) router.replace("/login");
    };
    return new QueryClient({
      queryCache: new QueryCache({ onError }),
      mutationCache: new MutationCache({ onError }),
      defaultOptions: {
        queries: { staleTime: 30_000, retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2 },
      },
    });
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
