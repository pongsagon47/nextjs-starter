import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * token แบบ stateless: base64url(JSON payload) + "." + HMAC-SHA256
 * ไม่ได้เข้ารหัส (อ่าน payload ได้) แต่แก้ไขไม่ได้ — ห้ามใส่ข้อมูลลับใน payload
 */
export type TokenPayload = {
  /** id ของเจ้าของ session (user.id) */
  sub: number;
  /** ประเภท session — เพิ่มได้ถ้ามีหลายฝั่ง (เช่น "admin") token ของฝั่งหนึ่งจะใช้กับอีกฝั่งไม่ได้ */
  kind: "user";
  /** unix seconds */
  exp: number;
};

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) {
    throw new Error("SESSION_SECRET is not set (ต้องยาวอย่างน้อย 32 ตัวอักษร)");
  }
  return value;
}

function sign(data: string): string {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

export function signToken(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}

export function verifyToken(token: string | undefined, kind: TokenPayload["kind"]): TokenPayload | null {
  if (!token) return null;
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;

  const expected = Buffer.from(sign(data));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString()) as TokenPayload;
    if (payload.kind !== kind || typeof payload.sub !== "number") return null;
    if (payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
