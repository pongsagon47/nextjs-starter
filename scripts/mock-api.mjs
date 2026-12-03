// Mock backend API สำหรับ dev — node:http ล้วน ไม่มี dependency · ข้อมูลอยู่ในหน่วยความจำ (รีสตาร์ต = เริ่มใหม่)
//
//   pnpm mock-api                         → http://127.0.0.1:4000
//   MOCK_API_PORT=4001 MOCK_ACCESS_TTL=30 MOCK_DELAY_MS=300 pnpm mock-api
//
// login ทดสอบ: admin / Admin@1234 (ทำได้ทุกอย่าง) · viewer / Viewer@1234 (ดูอย่างเดียว)
// access token = JWT (HS256, เซ็นด้วย MOCK_JWT_SECRET) claim: sub, username, name, perms, iat, exp — แบบที่ backend ส่วนใหญ่ออก
//   ตรวจที่ backend แบบ stateless (ลายเซ็น + exp) → logout ยกเลิกได้แค่ refresh token; access token ใช้ได้จนหมดอายุ
// refresh token = ค่าสุ่ม เก็บฝั่ง server (ยกเลิกได้)
// สัญญาของ API (แทน backend จริง — เปลี่ยนให้ตรงกับของทีมได้):
//   POST   /auth/login    { username, password }  → { accessToken, refreshToken, expiresIn, refreshExpiresIn }
//   POST   /auth/refresh  { refreshToken }        → แบบเดียวกับ login (หมุน refresh token ใหม่ทุกครั้ง)
//   POST   /auth/logout   { refreshToken }        → 204
//   GET    /auth/me                                → { id, username, name, role, permissions }
//   GET    /items?q=&status=                       → ItemDto[]
//   POST   /items         { name, note }          → 201 ItemDto
//   GET    /items/:id                              → ItemDto
//   PATCH  /items/:id/status { status }           → ItemDto
//   DELETE /items/:id                              → 204
//   GET    /health                                 → { status: "ok" }
// error: { code, message, fields? } · ทุก endpoint นอก /auth/login|refresh|logout และ /health ต้องมี Authorization: Bearer <accessToken>
//   401 = token ใช้ไม่ได้ · 403 = ไม่มีสิทธิ์ (items.view สำหรับอ่าน, items.edit สร้าง/เปลี่ยนสถานะ, items.delete ลบ)

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_API_PORT ?? 4000);
const HOST = process.env.MOCK_API_HOST ?? "127.0.0.1";
/** อายุ access token (วินาที) — ตั้งสั้นไว้ให้เห็นการ refresh อัตโนมัติตอน dev */
const ACCESS_TTL = Number(process.env.MOCK_ACCESS_TTL ?? 120);
const REFRESH_TTL = 7 * 24 * 60 * 60;
/** refresh token เก่ายังใช้ได้ช่วงสั้นๆ หลังหมุน — กันหลาย request ที่ refresh พร้อมกันหลุด login */
const REFRESH_REUSE_GRACE_MS = 10_000;
const DELAY_MS = Number(process.env.MOCK_DELAY_MS ?? 0);
const JWT_SECRET = process.env.MOCK_JWT_SECRET ?? "mock-jwt-secret-change-me";

const STATUSES = ["draft", "active", "archived"];
const NEXT_STATUSES = { draft: ["active"], active: ["archived"], archived: ["active"] };
const STATUS_LABEL = { draft: "ร่าง", active: "ใช้งาน", archived: "เก็บถาวร" };

/** role → permission (backend เป็นเจ้าของรายการนี้ · frontend อ่านผ่าน /auth/me) */
const ROLE_PERMISSIONS = {
  admin: ["items.view", "items.edit", "items.delete"],
  viewer: ["items.view"],
};
const users = [
  { id: 1, username: "admin", password: "Admin@1234", name: "ผู้ดูแลระบบ", role: "admin" },
  { id: 2, username: "viewer", password: "Viewer@1234", name: "ผู้ตรวจดู", role: "viewer" },
];
const now = () => new Date().toISOString();
let nextItemId = 1;
const items = [
  ["รายการตัวอย่าง 1", "สร้างจาก mock API", "active"],
  ["รายการตัวอย่าง 2", null, "draft"],
  ["รายการตัวอย่าง 3", null, "archived"],
].map(([name, note, status]) => ({ id: nextItemId++, name, note, status, created_by: 1, created_at: now(), updated_at: now() }));

/** token → { userId, exp (ms), rotatedAt?: ms } */
const refreshTokens = new Map();

const token = () => randomBytes(24).toString("base64url");
const nameKey = (name) => name.replaceAll(" ", "").toLowerCase();

const b64url = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const sign = (data) => createHmac("sha256", JWT_SECRET).update(data).digest("base64url");

function signJwt(user) {
  const iat = Math.floor(Date.now() / 1000);
  const payload = { sub: String(user.id), username: user.username, name: user.name, perms: ROLE_PERMISSIONS[user.role], iat, exp: iat + ACCESS_TTL };
  const data = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url(payload)}`;
  return `${data}.${sign(data)}`;
}

/** ตรวจลายเซ็น + exp → claims หรือ null */
function verifyJwt(jwt) {
  const [header, payload, signature] = String(jwt).split(".");
  if (!header || !payload || !signature) return null;
  const expected = Buffer.from(sign(`${header}.${payload}`));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
    return claims.exp * 1000 > Date.now() ? claims : null;
  } catch {
    return null;
  }
}

function issueTokens(userId) {
  const accessToken = signJwt(users.find((u) => u.id === userId));
  const refreshToken = token();
  refreshTokens.set(refreshToken, { userId, exp: Date.now() + REFRESH_TTL * 1000 });
  return { accessToken, refreshToken, expiresIn: ACCESS_TTL, refreshExpiresIn: REFRESH_TTL };
}

function toDto(item) {
  const by = users.find((u) => u.id === item.created_by);
  return { ...item, created_by: { id: by.id, name: by.name } };
}

class HttpError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    Object.assign(this, { status, code, fields });
  }
}

function authUser(req) {
  const [, value] = /^Bearer (.+)$/.exec(req.headers.authorization ?? "") ?? [];
  const claims = value && verifyJwt(value);
  const user = claims && users.find((u) => String(u.id) === claims.sub);
  if (!user) throw new HttpError(401, "unauthorized", "กรุณาเข้าสู่ระบบใหม่");
  return user;
}

/** ตรวจ token + สิทธิ์ — ไม่มีสิทธิ์ → 403 (backend คือผู้ตัดสินจริง ไม่ว่าหน้าจอจะซ่อนปุ่มหรือไม่) */
function requirePerm(req, code) {
  const user = authUser(req);
  if (!ROLE_PERMISSIONS[user.role].includes(code)) throw new HttpError(403, "forbidden", "ไม่มีสิทธิ์ทำรายการนี้");
  return user;
}

function findItem(id) {
  const item = items.find((i) => i.id === Number(id));
  if (!item) throw new HttpError(404, "not_found", "ไม่พบรายการ");
  return item;
}

function validateItem(body) {
  const name = String(body?.name ?? "").trim();
  const note = String(body?.note ?? "").trim();
  const fields = {};
  if (!name) fields.name = ["กรุณาระบุชื่อ"];
  else if (name.length > 200) fields.name = ["ชื่อยาวเกิน 200 ตัวอักษร"];
  if (note.length > 500) fields.note = ["หมายเหตุยาวเกิน 500 ตัวอักษร"];
  if (Object.keys(fields).length) throw new HttpError(422, "validation", "กรุณาตรวจสอบข้อมูล", fields);
  return { name, note: note || null };
}

/** [method, pattern, handler(req, params, body)] — handler คืน [status, body] */
const routes = [
  ["GET", /^\/health$/, () => [200, { status: "ok" }]],

  ["POST", /^\/auth\/login$/, (req, _p, body) => {
    const user = users.find((u) => u.username === String(body?.username ?? "").trim() && u.password === body?.password);
    if (!user) throw new HttpError(401, "invalid_credentials", "ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง");
    return [200, issueTokens(user.id)];
  }],

  ["POST", /^\/auth\/refresh$/, (_req, _p, body) => {
    const entry = refreshTokens.get(body?.refreshToken);
    const reused = entry?.rotatedAt && Date.now() - entry.rotatedAt > REFRESH_REUSE_GRACE_MS;
    if (!entry || entry.exp < Date.now() || reused) throw new HttpError(401, "invalid_refresh_token", "กรุณาเข้าสู่ระบบใหม่");
    entry.rotatedAt ??= Date.now();
    return [200, issueTokens(entry.userId)];
  }],

  ["POST", /^\/auth\/logout$/, (_req, _p, body) => {
    refreshTokens.delete(body?.refreshToken);
    return [204];
  }],

  ["GET", /^\/auth\/me$/, (req) => {
    const user = authUser(req);
    return [200, { id: user.id, username: user.username, name: user.name, role: user.role, permissions: ROLE_PERMISSIONS[user.role] }];
  }],

  ["GET", /^\/items$/, (req) => {
    requirePerm(req, "items.view");
    const url = new URL(req.url, "http://x");
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const status = url.searchParams.get("status");
    const rows = items
      .filter((i) => (!q || i.name.toLowerCase().includes(q)) && (!status || i.status === status))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return [200, rows.map(toDto)];
  }],

  ["POST", /^\/items$/, (req, _p, body) => {
    const user = requirePerm(req, "items.edit");
    const input = validateItem(body);
    if (items.some((i) => nameKey(i.name) === nameKey(input.name))) throw new HttpError(409, "duplicate_name", "มีรายการชื่อนี้อยู่แล้ว");
    const item = { id: nextItemId++, ...input, status: "draft", created_by: user.id, created_at: now(), updated_at: now() };
    items.push(item);
    return [201, toDto(item)];
  }],

  ["GET", /^\/items\/(\d+)$/, (req, [id]) => {
    requirePerm(req, "items.view");
    return [200, toDto(findItem(id))];
  }],

  ["PATCH", /^\/items\/(\d+)\/status$/, (req, [id], body) => {
    requirePerm(req, "items.edit");
    const item = findItem(id);
    const to = body?.status;
    if (!STATUSES.includes(to)) throw new HttpError(422, "validation", "สถานะไม่ถูกต้อง", { status: ["สถานะไม่ถูกต้อง"] });
    if (!NEXT_STATUSES[item.status].includes(to)) {
      throw new HttpError(409, "invalid_transition", `เปลี่ยนจาก "${STATUS_LABEL[item.status]}" เป็น "${STATUS_LABEL[to]}" ไม่ได้`);
    }
    Object.assign(item, { status: to, updated_at: now() });
    return [200, toDto(item)];
  }],

  ["DELETE", /^\/items\/(\d+)$/, (req, [id]) => {
    requirePerm(req, "items.delete");
    const item = findItem(id);
    if (item.status !== "draft") throw new HttpError(409, "not_deletable", "ลบได้เฉพาะรายการที่เป็นร่าง");
    items.splice(items.indexOf(item), 1);
    return [204];
  }],
];

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "bad_json", "รูปแบบข้อมูลไม่ถูกต้อง");
  }
}

createServer(async (req, res) => {
  const started = Date.now();
  const path = new URL(req.url, "http://x").pathname;
  let status = 500;
  let body;
  try {
    if (DELAY_MS) await new Promise((r) => setTimeout(r, DELAY_MS));
    const match = routes.find(([method, pattern]) => method === req.method && pattern.test(path));
    if (!match) throw new HttpError(404, "not_found", "ไม่พบ endpoint");
    const [, pattern, handler] = match;
    const params = pattern.exec(path).slice(1);
    [status, body] = await handler(req, params, ["POST", "PATCH", "PUT"].includes(req.method) ? await readJson(req) : undefined);
  } catch (err) {
    if (err instanceof HttpError) {
      status = err.status;
      body = { code: err.code, message: err.message, ...(err.fields && { fields: err.fields }) };
    } else {
      console.error(err);
      body = { code: "internal", message: "เกิดข้อผิดพลาดที่ server" };
    }
  }
  res.writeHead(status, body === undefined ? {} : { "Content-Type": "application/json; charset=utf-8" });
  res.end(body === undefined ? undefined : JSON.stringify(body));
  console.log(`${req.method} ${req.url} → ${status} (${Date.now() - started}ms)`);
}).listen(PORT, HOST, () => {
  console.log(`mock API on http://${HOST}:${PORT} · access token (JWT) ${ACCESS_TTL}s · login admin / Admin@1234, viewer / Viewer@1234`);
});
