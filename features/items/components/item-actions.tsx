"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToastHost } from "@/components/ui/use-toast";
import type { ItemStatus } from "@/db/enums";
import { changeItemStatus, deleteItem } from "@/features/items/action";
import { canDelete, ITEM_STATUS_LABEL, nextStatuses } from "@/features/items/domain";

/** ปุ่มเปลี่ยนสถานะ/ลบ — แสดงเฉพาะที่กฎใน domain อนุญาต (action ตรวจซ้ำบน server) */
export function ItemActions({ id, status }: { id: number; status: ItemStatus }) {
  const [pending, startTransition] = useTransition();
  const toast = useToastHost();
  const router = useRouter();

  function changeTo(to: ItemStatus) {
    startTransition(async () => {
      const result = await changeItemStatus(id, to);
      toast(result.ok ? `เปลี่ยนเป็น "${ITEM_STATUS_LABEL[to].label}" แล้ว` : result.error, result.ok);
    });
  }

  function remove() {
    if (!confirm("ลบรายการนี้?")) return;
    startTransition(async () => {
      const result = await deleteItem(id);
      if (!result.ok) return toast(result.error, false);
      toast("ลบรายการแล้ว");
      router.replace("/items");
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {nextStatuses(status).map((to) => (
        <Button key={to} variant="outline" disabled={pending} onClick={() => changeTo(to)}>
          เปลี่ยนเป็น “{ITEM_STATUS_LABEL[to].label}”
        </Button>
      ))}
      {canDelete(status) && (
        <Button variant="outline-danger" disabled={pending} onClick={remove}>
          ลบ
        </Button>
      )}
    </div>
  );
}
