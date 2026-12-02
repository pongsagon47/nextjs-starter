import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { Suspense } from "react";
import { verifySession } from "@/features/auth/session";
import { ItemForm } from "@/features/items/components/item-form";
import { ItemSearch } from "@/features/items/components/item-search";
import { listItems } from "@/features/items/api";
import { itemKeys } from "@/features/items/domain";
import { itemFilterSchema } from "@/features/items/schema";
import { serverApi } from "@/lib/api/server";

/** composition: shell แบบ sync + ส่วนที่อ่าน session/searchParams อยู่ใน <Suspense> (cacheComponents) */
export default function ItemsPage({ searchParams }: PageProps<"/items">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">รายการ</h1>
      <ItemForm />
      <Suspense fallback={<p className="text-sm text-ink-2">กำลังโหลด…</p>}>
        <Items searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** ดึงผลแรกบน server แล้วส่งต่อให้ TanStack ฝั่ง client ด้วย query key เดียวกัน — client ค้นหาต่อเองโดยไม่โหลดซ้ำ */
async function Items({ searchParams }: Pick<PageProps<"/items">, "searchParams">) {
  await verifySession();
  const filter = itemFilterSchema.parse(await searchParams);
  const queryClient = new QueryClient();
  // query() แทน prefetchQuery ที่ถูก deprecate (TanStack 5.108) — กลืน error ไว้แบบเดิม: query จะอยู่ในสถานะ error
  // แล้ว client ลองโหลดใหม่เองและแสดงข้อความ (401 ไม่ถึงตรงนี้ เพราะ verifySession พาไป /login ก่อน)
  await queryClient.query({ queryKey: itemKeys.list(filter), queryFn: () => listItems(serverApi, filter) }).catch(() => {});
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ItemSearch initialFilter={filter} />
    </HydrationBoundary>
  );
}
