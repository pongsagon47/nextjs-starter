/** ข้อผิดพลาดที่ตั้งใจแสดงให้ผู้ใช้เห็น (ตรวจฝั่งเราเองก่อนเรียก API) — runAction แปลงเป็น { ok: false, error } */
export class ActionError extends Error {}

/**
 * ผลของ server action: สำเร็จ (+ ข้อมูลเพิ่มตาม T) หรือข้อความ error
 * fieldErrors = error รายช่อง จาก zod (z.flattenError) หรือจาก backend (ApiError.fields)
 */
export type ActionResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };
