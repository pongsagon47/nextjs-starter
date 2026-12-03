import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { can, PERMISSIONS } from "@/features/auth/domain";
import { requirePermission } from "@/features/auth/session";
import { findItem } from "@/features/items/api";
import { ItemActions } from "@/features/items/components/item-actions";
import { StatusBadge } from "@/features/items/components/status-badge";
import { serverApi } from "@/lib/api/server";
import { formatDateTime } from "@/lib/format";

export default function ItemPage({ params }: PageProps<"/items/[id]">) {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/items" className="text-sm text-ink-2 hover:text-ink">
        ← กลับไปหน้ารายการ
      </Link>
      <Suspense fallback={<p className="text-sm text-ink-2">กำลังโหลด…</p>}>
        <ItemDetail params={params} />
      </Suspense>
    </div>
  );
}

async function ItemDetail({ params }: Pick<PageProps<"/items/[id]">, "params">) {
  const session = await requirePermission(PERMISSIONS.items.view);
  const id = Number((await params).id);
  const item = Number.isInteger(id) && id > 0 ? await findItem(serverApi, id) : null;
  if (!item) notFound();

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-xl font-semibold">{item.name}</h1>
        <StatusBadge status={item.status} />
      </div>
      {item.note && <p className="text-sm whitespace-pre-line">{item.note}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm text-ink-2">
        <dt>สร้างโดย</dt>
        <dd>{item.createdBy}</dd>
        <dt>สร้างเมื่อ</dt>
        <dd>{formatDateTime(item.createdAt)}</dd>
        <dt>แก้ไขล่าสุด</dt>
        <dd>{formatDateTime(item.updatedAt)}</dd>
      </dl>
      <ItemActions
        id={item.id}
        status={item.status}
        canEdit={can(session.permissions, PERMISSIONS.items.edit)}
        canRemove={can(session.permissions, PERMISSIONS.items.delete)}
      />
    </article>
  );
}
