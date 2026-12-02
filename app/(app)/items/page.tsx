import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { verifySession } from "@/features/auth/session";
import { ItemFilters } from "@/features/items/components/item-filters";
import { ItemForm } from "@/features/items/components/item-form";
import { ItemList } from "@/features/items/components/item-list";
import { listItems } from "@/features/items/repository";
import { itemFilterSchema } from "@/features/items/schema";

/** composition: shell แบบ sync + ส่วนที่อ่าน session/searchParams อยู่ใน <Suspense> (cacheComponents) */
export default function ItemsPage({ searchParams }: PageProps<"/items">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">รายการ</h1>
        <ButtonLink href="/items/import" variant="outline" size="sm">
          นำเข้า CSV
        </ButtonLink>
      </div>
      <ItemForm />
      <Suspense fallback={<p className="text-sm text-ink-2">กำลังโหลด…</p>}>
        <Items searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Items({ searchParams }: Pick<PageProps<"/items">, "searchParams">) {
  await verifySession();
  const filter = itemFilterSchema.parse(await searchParams);
  const items = await listItems(filter);
  return (
    <section className="flex flex-col gap-3">
      <ItemFilters filter={filter} />
      <ItemList items={items} />
    </section>
  );
}
