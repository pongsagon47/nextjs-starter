"use client";

import { useEffect, useState } from "react";
import { Input, Select } from "@/components/ui/form";
import { ITEM_STATUSES, ITEM_STATUS_LABEL, type ItemFilter, type ItemStatus } from "@/features/items/domain";
import { useItems } from "@/features/items/hook";
import { ItemList } from "./item-list";

const DEBOUNCE_MS = 300;

/**
 * ค้นหาขณะพิมพ์ — ตัวอย่างเส้นทางฝั่ง client (TanStack Query → /api/backend)
 * ผลแรกมาจาก server (prefetch + HydrationBoundary ใน page) ด้วย query key เดียวกัน จึงไม่ต้องโหลดซ้ำตอนเปิดหน้า
 * ตัวกรองเขียนลง URL ด้วย history.replaceState (แชร์ลิงก์/รีเฟรชได้ โดยไม่ render หน้าใหม่บน server)
 */
export function ItemSearch({ initialFilter }: { initialFilter: ItemFilter }) {
  const [q, setQ] = useState(initialFilter.q);
  const [status, setStatus] = useState<ItemStatus | undefined>(initialFilter.status);
  const [filter, setFilter] = useState<ItemFilter>(initialFilter);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = { q: q.trim(), status };
      setFilter(next);
      const params = new URLSearchParams({ ...(next.q && { q: next.q }), ...(next.status && { status: next.status }) });
      window.history.replaceState(null, "", params.size ? `?${params}` : window.location.pathname);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [q, status]);

  const { data, isError, isFetching } = useItems(filter);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ค้นหาชื่อ"
          size="md"
          className="min-w-48 flex-1"
          aria-label="ค้นหาชื่อ"
        />
        <Select
          value={status ?? ""}
          onChange={(e) => setStatus((e.target.value || undefined) as ItemStatus | undefined)}
          size="md"
          className="w-36"
          aria-label="สถานะ"
        >
          <option value="">ทุกสถานะ</option>
          {ITEM_STATUSES.map((s) => (
            <option key={s} value={s}>
              {ITEM_STATUS_LABEL[s].label}
            </option>
          ))}
        </Select>
      </div>
      {isError ? (
        <p className="text-sm text-error">โหลดรายการไม่สำเร็จ</p>
      ) : (
        <div className={isFetching ? "opacity-60 transition-opacity" : undefined}>{data && <ItemList items={data} />}</div>
      )}
    </section>
  );
}
