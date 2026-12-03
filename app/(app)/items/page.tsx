import { Suspense } from "react";
import { can, PERMISSIONS } from "@/features/auth/domain";
import { requirePermission } from "@/features/auth/session";
import { listItems } from "@/features/items/api";
import { ItemFilters } from "@/features/items/components/item-filters";
import { ItemForm } from "@/features/items/components/item-form";
import { ItemList } from "@/features/items/components/item-list";
import { itemFilterSchema } from "@/features/items/schema";
import { serverApi } from "@/lib/api/server";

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

/** หน้ามีสิทธิ์เฉพาะ → requirePermission (คืน session ไว้เช็คสิทธิ์ย่อย) · ตัวกรองอยู่ใน URL (GET form) */
async function Items({ searchParams }: Pick<PageProps<"/items">, "searchParams">) {
  const session = await requirePermission(PERMISSIONS.items.view);
  const filter = itemFilterSchema.parse(await searchParams);
  const items = await listItems(serverApi, filter);
  return (
    <>
      {can(session.permissions, PERMISSIONS.items.edit) && <ItemForm />}
      <section className="flex flex-col gap-3">
        <ItemFilters filter={filter} />
        <ItemList items={items} />
      </section>
    </>
  );
}
