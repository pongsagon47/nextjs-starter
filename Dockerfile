# syntax=docker/dockerfile:1.7
#
# Image ของแอป (Next.js output: standalone)
#
#   docker build --build-arg NEXT_DEPLOYMENT_ID=<image tag> \
#     --secret id=next_actions_key,env=NEXT_SERVER_ACTIONS_ENCRYPTION_KEY -t <image> .
#
# runtime (ค่า DB_* / SESSION_SECRET มาจาก environment หรือไฟล์ .env ที่ mount ไว้ที่ /app/.env):
#   node server.js              → เว็บ (port 3000)
#   node ops/migrate.cjs        → migrate DB (รันก่อนเว็บ: compose service "migrate" / k8s Job)
#   node ops/create-user.cjs    → สร้างผู้ใช้ / รีเซ็ตรหัสผ่าน (APP_USERNAME, APP_PASSWORD, APP_NAME)

ARG NODE_IMAGE=node:24-alpine

# ── deps: ติดตั้ง dependency จาก lockfile ─────────────────────────────────────
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# ── build: next build + bundle สคริปต์ ops ────────────────────────────────────
FROM ${NODE_IMAGE} AS build
WORKDIR /app
RUN corepack enable
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# กัน version skew ตอน rolling update (หลาย pod คนละ version) — ส่ง image tag มา
ARG NEXT_DEPLOYMENT_ID=""
ENV NEXT_DEPLOYMENT_ID=${NEXT_DEPLOYMENT_ID}
# key เข้ารหัส Server Actions ส่งเป็น build secret (ไม่ติดไปใน layer) — ไม่ส่ง = สุ่มใหม่ทุก build
# (หลาย pod / rolling update ต้องใช้ key เดียวกัน ไม่งั้น action ของหน้าเก่าเรียกไม่ได้)
RUN --mount=type=secret,id=next_actions_key,required=false \
    set -eu; \
    if [ -s /run/secrets/next_actions_key ]; then \
      export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$(cat /run/secrets/next_actions_key)"; \
    fi; \
    pnpm build; \
    pnpm build:ops

# ── runtime: เฉพาะไฟล์ที่ต้องใช้ รันด้วย user ที่ไม่ใช่ root ──────────────────────
FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/db/migrations ./db/migrations
COPY --from=build --chown=node:node /app/dist/ops ./ops

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
