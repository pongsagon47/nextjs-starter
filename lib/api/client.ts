export type ApiRequestInit = Omit<RequestInit, "body"> & { body?: BodyInit; json?: unknown };
export type ApiClient = <T>(path: string, init?: ApiRequestInit) => Promise<T>;

/** error จาก backend — รูปแบบ body: { code, message, fields? } (ดู scripts/mock-api.mjs) */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
    readonly fields?: Record<string, string[] | undefined>,
  ) {
    super(message);
  }
}

type Options = {
  /** ฟังก์ชัน = อ่านตอนเรียกจริง (หลัง getToken) — ใช้กับค่าจาก env ที่ไม่มีตอน build */
  baseUrl: string | (() => string);
  getToken?: () => string | undefined | Promise<string | undefined>;
  credentials?: RequestCredentials;
  timeoutMs?: number;
};

/** fetch wrapper ที่ใช้ทั้งฝั่ง server และ browser — ใส่ Bearer token, JSON, timeout และแปลง error เป็น ApiError */
export function createApiClient({ baseUrl, getToken, credentials, timeoutMs = 15_000 }: Options): ApiClient {
  return async <T>(path: string, { json, body, headers: h, signal, ...init }: ApiRequestInit = {}) => {
    const headers = new Headers(h);
    // อ่าน token ก่อน baseUrl: ตอน prerender, cookies() หยุด render ไว้ก่อนจะไปอ่าน env ที่ยังไม่มี
    const token = await getToken?.();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (json !== undefined) headers.set("Content-Type", "application/json");

    const base = typeof baseUrl === "function" ? baseUrl() : baseUrl;
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers,
      credentials,
      body: json !== undefined ? JSON.stringify(json) : body,
      signal: signal ?? AbortSignal.timeout(timeoutMs),
    });
    const data: unknown = res.status === 204 ? undefined : await res.json().catch(() => undefined);
    if (!res.ok) {
      const e = (data ?? {}) as { message?: string; code?: string; fields?: Record<string, string[]> };
      throw new ApiError(res.status, e.message ?? res.statusText, e.code, e.fields);
    }
    return data as T;
  };
}
