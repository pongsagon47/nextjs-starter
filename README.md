# nextjs-starter (branch `api`)

Next.js 16 (App Router) starter แบบ **Feature-first Layered Architecture** สำหรับกรณีที่ **Next เป็น frontend ของ backend API** (ไม่ต่อ DB เอง) — แบบเบา: ทุกอย่างผ่าน server (Server Component + server action)

- Next.js 16 (`cacheComponents`), React 19, Tailwind CSS v4, TypeScript, zod 4
- login กับ backend → access + refresh token เก็บใน **cookie httpOnly** และ **refresh อัตโนมัติ** ใน `proxy.ts`
- สิทธิ์ (`PERMISSIONS`, `requirePermission`) · จัดการ 401/403 ที่จุดกลาง · หน้า 403 / 404 / 500
- mock API ในตัว (`scripts/mock-api.mjs`, node:http) ออก JWT จริง มีผู้ใช้ 2 role — รันได้ทันทีโดยไม่ต้องมี backend
- Docker: image แบบ standalone + `compose.yaml` (mock API + แอป)

| branch | ใช้เมื่อ |
|---|---|
| `main` | Next ต่อ MySQL เอง (Drizzle) |
| `api` (นี่) | ใช้ backend API · ทุกอย่างผ่าน server |
| `api-tanstack` | `api` + เส้นทางฝั่ง client (TanStack Query, `/api/backend`) สำหรับค้นหาขณะพิมพ์, polling, infinite scroll |

## เริ่มใช้

```bash
npx degit pongsagon47/nextjs-starter#api my-app
cd my-app
pnpm install
cp .env.example .env
pnpm mock-api        # terminal 1 — mock backend ที่ http://127.0.0.1:4000
pnpm dev             # terminal 2 — login: admin / Admin@1234 (ทำได้ทุกอย่าง) · viewer / Viewer@1234 (ดูอย่างเดียว)
```

ใช้ backend จริง: ตั้ง `API_URL` ใน `.env` แล้วไม่ต้องเปิด mock — สัญญาของ API (endpoint, token, error) อยู่บนหัวไฟล์ `scripts/mock-api.mjs`

## โครงสร้าง

```
app/
├── layout.tsx · globals.css       ToastProvider · design tokens ใน @theme
├── login/page.tsx
├── (app)/layout.tsx               โครงหน้าหลัง login
├── (app)/items/page.tsx · items/[id]/page.tsx
├── (app)/forbidden · not-found.tsx · error.tsx       403 / 404 / 500 ในโครงของแอป
├── not-found.tsx · error.tsx · global-error.tsx      404 ของ URL ที่ไม่มี / error นอกโครงแอป
└── api/health/route.ts

features/
├── auth/        domain.ts (PERMISSIONS, can) · session.ts (verifySession, requirePermission) · action.ts (login/logout) · components/
└── items/       ← feature ตัวอย่าง: copy รูปนี้ไปทำ feature ใหม่
    ├── api.ts         endpoint ของ backend (อ่าน + เขียน) รับ ApiClient · แปลงรูปแบบ API → type ของ UI
    ├── action.ts      "use server" — การเขียนเท่านั้น: zod → api.ts ผ่าน runAction → refresh()
    ├── domain.ts      type ของ UI · ป้าย · กฎซ่อน/แสดงปุ่ม
    ├── schema.ts      zod ของฟอร์ม (form และ action ใช้ตัวเดียวกัน)
    └── components/

lib/
├── api/           client.ts (fetch + ApiError) · server.ts (serverApi: 401/403) · config.ts (cookie) · refresh.ts · action-scope.ts
├── action-runner.ts   runAction / ActionResult / ActionError
└── format.ts · cn.ts
components/ui/     Button, form, toast, StatusPage
proxy.ts           ต้องมี cookie + refresh token อัตโนมัติ
scripts/mock-api.mjs
```

ไฟล์ต่อ feature: `api.ts`, `action.ts`, `domain.ts`, `components/` (+ `schema.ts` เมื่อมีฟอร์ม) — ไม่มี `repository.ts`: หน้าเรียก `api.ts` กับ `serverApi` ตรงๆ (ห่ออีกชั้นจะเป็นแค่ pass-through)

**ทำไม `api.ts` กับ `action.ts` แยกกัน:** ทุก export ของไฟล์ `"use server"` คือ endpoint ที่ browser เรียกได้ และรันทีละตัวแบบ POST — ถ้ารวมการอ่านไว้ด้วย ฟังก์ชันอ่านทุกตัวจะกลายเป็น endpoint สาธารณะโดยไม่ตั้งใจ

## การทำงานของ token

```
login (server action) ── POST /auth/login ──▶ backend
   └─ ตั้ง cookie httpOnly: access_token (หมดก่อน backend 30 วิ) + refresh_token

ทุก request ── proxy.ts
   ├─ มี access_token                  → ผ่าน
   ├─ ไม่มี แต่มี refresh_token       → POST /auth/refresh → ใส่ token ใหม่ใน request นี้ + ตั้ง cookie ใน response
   ├─ refresh ถูกปฏิเสธ (4xx) / ไม่มีเลย → ลบ cookie → /login
   └─ backend ล่ม (5xx, network)       → ปล่อยผ่าน ไม่ลบ cookie (หน้าแสดง 500)

Server Component / action ── serverApi ── Bearer จาก cookie ──▶ backend
```

- refresh ทำที่ `proxy.ts` เพราะ Server Component ตั้ง cookie ไม่ได้ — ถ้า refresh ตอน render จะเก็บ refresh token ที่หมุนใหม่ไม่ได้
- หลาย request พร้อมกันใช้ผล refresh เดียวกัน (`lib/api/refresh.ts`) — ถ้ารันหลาย instance แนะนำให้ backend ยอมให้ refresh token เก่าใช้ซ้ำได้ช่วงสั้นๆ (mock ให้ 10 วินาที)
- browser ไม่เคยเห็น token และไม่เห็นการเรียก backend เลย (ทุกอย่างรันบน server) — แต่ทุกอย่างที่ส่งถึง browser (props, ผลของ action) เปิดดูได้ใน Network

## สิทธิ์และการตรวจ session

backend เป็นผู้ตัดสินจริง (ตรวจ token + สิทธิ์ทุก call) — ฝั่ง Next พาผู้ใช้ไปหน้าที่ถูก และซ่อนสิ่งที่ใช้ไม่ได้

| หน้าแบบไหน | ใส่อะไร |
|---|---|
| ดึงข้อมูลจาก backend อย่างเดียว | ไม่ต้องใส่อะไร — proxy กันคนไม่มี cookie, `serverApi` เจอ 401 → `/login`, 403 → `/forbidden` |
| ต้องมีสิทธิ์เฉพาะ | `const session = await requirePermission(PERMISSIONS.items.view)` |
| ต้องใช้ข้อมูลผู้ใช้ (ชื่อ, สิทธิ์ที่ส่งลง component) | `await verifySession()` หรือใช้ session ที่ `requirePermission` คืน |
| แสดงเนื้อหาที่ต้อง login แต่ไม่ดึงอะไรจาก backend | `await verifySession()` (proxy ดูแค่ว่ามี cookie) |

- ปุ่ม/เมนู: ซ่อนด้วย `can(session.permissions, PERMISSIONS.items.edit)` ส่งลงเป็น props — เป็น UX ไม่ใช่ความปลอดภัย
- รหัสสิทธิ์อยู่ที่ `features/auth/domain.ts` (`PERMISSIONS`) — ใช้ค่าคงที่เสมอ พิมพ์ผิด TypeScript จับได้
- การเขียนทุกตัวผ่าน `runAction`: 4xx (403, 409, 422) → ข้อความในฟอร์ม/toast · 401 → `/login` · error อื่น → ข้อความกลาง + log ที่ server
- `serverApi` รู้ว่ากำลังรันใน action หรือระหว่าง render จาก `lib/api/action-scope.ts` (AsyncLocalStorage ที่ `runAction` ตั้ง): 403 ตอน render → `/forbidden`, ใน action → ข้อความ
- ห้าม `.catch(() => {})` รอบการเรียก `serverApi` — จะกลืน redirect ไปด้วย · catch เฉพาะ `ApiError` ที่ต้องการ หรือเรียก `unstable_rethrow(err)` ก่อน
- `verifySession()` ถาม `/auth/me` (สดเสมอ, cache ต่อ request) · อยากเลี่ยงการยิง: ถอด claim จาก access token (JWT) แทน — **ต้องตรวจลายเซ็น** ด้วย key ของ backend เพราะผู้ใช้แก้ cookie ของตัวเองได้

## หน้าสถานะ (403 / 404 / 500)

| กรณี | ไปที่ |
|---|---|
| ไม่มีสิทธิ์ | `app/(app)/forbidden/page.tsx` |
| `notFound()` ในแอป เช่น `/items/999` | `app/(app)/not-found.tsx` (ในโครงของแอป) |
| URL ที่ไม่มีหน้านี้ | `app/not-found.tsx` |
| backend 500 / ล่ม / bug ระหว่าง render | `app/(app)/error.tsx` (ปุ่มลองใหม่ + รหัสอ้างอิง `digest` ไว้ค้น log) |
| error จาก layout ของ `(app)` / root layout | `app/error.tsx` / `app/global-error.tsx` |

- ทุกหน้าสถานะใช้ `components/ui/status-page.tsx`
- `error.tsx` ไม่ครอบ layout ของ segment เดียวกัน → component ใน layout ที่เรียก backend (`UserMenu`) จับ error เอง

## เพิ่ม feature ใหม่

1. `features/<name>/domain.ts` — type ที่ UI ใช้ (เขียนเอง) + ป้าย/กฎ · เพิ่มรหัสสิทธิ์ใน `features/auth/domain.ts`
2. `api.ts` — endpoint + แปลงรูปแบบดิบ (snake_case, ISO string) เป็น type ของ UI
3. `action.ts` — การเขียน (zod → `api.ts` ผ่าน `runAction`) · `schema.ts` เมื่อมีฟอร์ม
4. แยก `service.ts` เมื่อ workflow เรียก API หลายตัวต่อกัน, ถูกเรียกจากหลายจุด หรือยาวเกิน ~60 บรรทัด (docs/architecture-rules.md §5)
5. หน้า `app/(app)/<name>/page.tsx` (+ `requirePermission` ถ้ามีสิทธิ์เฉพาะ) + ลิงก์ใน `app/(app)/layout.tsx`
6. ต้องการข้อมูลที่เปลี่ยนตามการพิมพ์/สด (ค้นหาขณะพิมพ์, polling) → ดู branch `api-tanstack`

กฎเต็มอยู่ใน [docs/architecture-rules.md](docs/architecture-rules.md) · ESLint บังคับ: ห้าม import จาก `app/`, ห้ามใช้ `_components`, `components/ui` / `lib` ห้าม import `features/`

## Docker

```bash
docker compose up -d mock-api                # แค่ mock API ไว้รัน pnpm dev บนเครื่อง
docker compose --profile app up --build      # mock API + แอป ที่ http://localhost:3000 (APP_PORT)
```

- `Dockerfile` 3 stage (deps → build → runtime) ใช้ `node:24-alpine` รันด้วย user `node` · `API_URL` ตั้งตอนรัน
- deploy หลาย instance: build ด้วย `--build-arg NEXT_DEPLOYMENT_ID=<tag>` และ `--secret id=next_actions_key,env=NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` (key เดียวกันทุก build)

## ใช้กับ Claude Code

Claude อ่าน `CLAUDE.md` เองทุกครั้ง และ `CLAUDE.md` ชี้ไปที่กฎใน `docs/architecture-rules.md` — ไม่ติดตั้งอะไรเพิ่มก็ทำตามโครงนี้ได้

แนะนำให้ติดตั้ง skill `nextjs-structure` จาก [share-skill](https://github.com/pongsagon47/share-skill) เพิ่ม (ครั้งเดียวต่อเครื่อง):

```bash
git clone https://github.com/pongsagon47/share-skill.git ~/share-skill && ~/share-skill/install.sh
```

`docs/architecture-rules.md` เป็นสำเนาจาก share-skill — แก้กฎที่ต้นฉบับแล้ว copy มาทับ
