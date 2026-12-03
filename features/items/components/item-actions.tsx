"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToastHost } from "@/components/ui/use-toast";
import { deleteItem } from "@/features/items/action";
import { canDelete, ITEM_STATUS_LABEL, itemKeys, nextStatuses, type ItemStatus } from "@/features/items/domain";
import { useChangeItemStatus } from "@/features/items/hook";

/**
 * ปุ่มเปลี่ยนสถานะ/ลบ — แสดงเฉพาะที่สิทธิ์ (canEdit/canRemove จากหน้า) และกฎใน domain อนุญาต · backend ตรวจซ้ำ
 * ตัวอย่างการเขียน 2 แบบ: เปลี่ยนสถานะ = useMutation จาก browser · ลบ = server action
 */
export function ItemActions({
  id,
  status,
  canEdit,
  canRemove,
}: {
  id: number;
  status: ItemStatus;
  canEdit: boolean;
  canRemove: boolean;
}) {
  const [deleting, startDelete] = useTransition();
  const changeStatus = useChangeItemStatus();
  const queryClient = useQueryClient();
  const toast = useToastHost();
  const router = useRouter();
  const pending = deleting || changeStatus.isPending;

  function changeTo(to: ItemStatus) {
    changeStatus.mutate(
      { id, status: to },
      {
        onSuccess: () => {
          toast(`เปลี่ยนเป็น "${ITEM_STATUS_LABEL[to].label}" แล้ว`);
          // หน้านี้ render บน server → ขอ render ใหม่ให้เห็นสถานะล่าสุด
          router.refresh();
        },
        onError: (err) => toast(err.message, false),
      },
    );
  }

  function remove() {
    if (!confirm("ลบรายการนี้?")) return;
    startDelete(async () => {
      const result = await deleteItem(id);
      if (!result.ok) return toast(result.error, false);
      toast("ลบรายการแล้ว");
      queryClient.invalidateQueries({ queryKey: itemKeys.all });
      router.replace("/items");
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {canEdit &&
        nextStatuses(status).map((to) => (
          <Button key={to} variant="outline" disabled={pending} onClick={() => changeTo(to)}>
            เปลี่ยนเป็น “{ITEM_STATUS_LABEL[to].label}”
          </Button>
        ))}
      {canRemove && canDelete(status) && (
        <Button variant="outline-danger" disabled={pending} onClick={remove}>
          ลบ
        </Button>
      )}
    </div>
  );
}
