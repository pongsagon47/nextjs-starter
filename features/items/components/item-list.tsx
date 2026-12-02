import Link from "next/link";
import type { ItemRow } from "@/features/items/repository";
import { formatDateTime } from "@/lib/format";
import { StatusBadge } from "./status-badge";

export function ItemList({ items }: { items: ItemRow[] }) {
  if (items.length === 0) return <p className="py-10 text-center text-sm text-ink-2">ไม่พบรายการ</p>;

  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-white">
      {items.map((row) => (
        <li key={row.id}>
          <Link href={`/items/${row.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-alt">
            <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
            <span className="hidden text-xs text-ink-2 sm:inline">{formatDateTime(row.updatedAt)}</span>
            <StatusBadge status={row.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
