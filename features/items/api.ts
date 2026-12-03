import { ApiError, type ApiClient } from "@/lib/api/client";
import type { Item, ItemDetail, ItemFilter, ItemStatus } from "./domain";
import type { ItemInput } from "./schema";

/**
 * endpoint ของ items (อ่าน + เขียน) — page และ action เรียกด้วย serverApi · ถ้าเพิ่มเส้นทาง client (TanStack) ไฟล์นี้ใช้ต่อได้กับ browserApi
 * ไม่มี repository.ts: ฝั่ง server แค่ส่ง serverApi เข้ามา — ถ้าห่ออีกชั้นจะเป็น pass-through
 * แปลงรูปแบบดิบของ API (snake_case, ISO string) เป็น type ของ UI ที่นี่ที่เดียว
 */
type ItemDto = {
  id: number;
  name: string;
  note: string | null;
  status: ItemStatus;
  created_by: { id: number; name: string };
  created_at: string;
  updated_at: string;
};

const toItem = (d: ItemDto): Item => ({ id: d.id, name: d.name, status: d.status, updatedAt: new Date(d.updated_at) });
const toDetail = (d: ItemDto): ItemDetail => ({
  ...toItem(d),
  note: d.note,
  createdAt: new Date(d.created_at),
  createdBy: d.created_by.name,
});

export async function listItems(api: ApiClient, filter: ItemFilter, init?: { signal?: AbortSignal }) {
  const qs = new URLSearchParams({ ...(filter.q && { q: filter.q }), ...(filter.status && { status: filter.status }) });
  const rows = await api<ItemDto[]>(`/items${qs.size ? `?${qs}` : ""}`, init);
  return rows.map(toItem);
}

/** ไม่พบ → null (หน้าเรียก notFound เอง) */
export async function findItem(api: ApiClient, id: number) {
  try {
    return toDetail(await api<ItemDto>(`/items/${id}`));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export async function createItem(api: ApiClient, input: ItemInput) {
  return toItem(await api<ItemDto>("/items", { method: "POST", json: input }));
}

export async function changeItemStatus(api: ApiClient, id: number, status: ItemStatus) {
  return toDetail(await api<ItemDto>(`/items/${id}/status`, { method: "PATCH", json: { status } }));
}

export async function deleteItem(api: ApiClient, id: number) {
  await api(`/items/${id}`, { method: "DELETE" });
}
