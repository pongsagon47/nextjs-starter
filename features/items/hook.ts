"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { browserApi } from "@/lib/api/browser";
import { changeItemStatus, listItems } from "./api";
import { itemKeys, type ItemFilter, type ItemStatus } from "./domain";

/** รายการตามตัวกรอง — เปลี่ยนตัวกรองแล้วดึงใหม่จาก browser (ไม่ต้อง render หน้าใหม่ทั้งหน้า) */
export function useItems(filter: ItemFilter) {
  return useQuery({
    queryKey: itemKeys.list(filter),
    queryFn: ({ signal }) => listItems(browserApi, filter, { signal }),
    // ระหว่างพิมพ์ค้นหา แสดงผลเดิมไว้จนกว่าผลใหม่จะมา (ไม่กระพริบเป็น loading)
    placeholderData: keepPreviousData,
  });
}

/** เปลี่ยนสถานะจาก browser (ผ่าน /api/backend) — สำเร็จแล้วล้าง cache ของรายการทั้งหมด */
export function useChangeItemStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: ItemStatus }) => changeItemStatus(browserApi, id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: itemKeys.all }),
  });
}
