import type { ItemStatus } from "@/db/enums";
import { ITEM_STATUS_LABEL } from "@/features/items/domain";

export function StatusBadge({ status }: { status: ItemStatus }) {
  const { label, className } = ITEM_STATUS_LABEL[status];
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>{label}</span>;
}
