import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { Suspense } from "react";
import { can, PERMISSIONS } from "@/features/auth/domain";
import { requirePermission } from "@/features/auth/session";
import { listItems } from "@/features/items/api";
import { ItemForm } from "@/features/items/components/item-form";
import { ItemSearch } from "@/features/items/components/item-search";
import { itemKeys } from "@/features/items/domain";
import { itemFilterSchema } from "@/features/items/schema";
import { serverApi } from "@/lib/api/server";
import { prefetch } from "@/lib/query";

/** composition: shell แบบ sync + ส่วนที่อ่าน session/searchParams อยู่ใน <Suspense> (cacheComponents) */
export default function ItemsPage({ searchParams }: PageProps<"/items">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">รายการ</h1>
      <Suspense fallback={<p className="text-sm text-ink-2">กำลังโหลด…</p>}>
        <Items searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/**
 * หน้ามีสิทธิ์เฉพาะ → requirePermission (คืน session ไว้เช็คสิทธิ์ย่อย)
 * ดึงผลแรกบน server แล้วส่งต่อให้ TanStack ฝั่ง client ด้วย query key เดียวกัน
 */
async function Items({ searchParams }: Pick<PageProps<"/items">, "searchParams">) {
  const session = await requirePermission(PERMISSIONS.items.view);
  const filter = itemFilterSchema.parse(await searchParams);
  const queryClient = new QueryClient();
  await prefetch(queryClient, { queryKey: itemKeys.list(filter), queryFn: () => listItems(serverApi, filter) });
  return (
    <>
      {can(session.permissions, PERMISSIONS.items.edit) && <ItemForm />}
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ItemSearch initialFilter={filter} />
      </HydrationBoundary>
    </>
  );
}
