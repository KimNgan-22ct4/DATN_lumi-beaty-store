# backend/Dockerfile — build từ thư mục gốc monorepo
FROM node:22-alpine AS base

# ── Cài thư viện ───────────────────────────────────────────────────────────
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Lockfile của monorepo có cả workspace frontend nên cần đủ package.json của các workspace
COPY package.json package-lock.json* ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
# Cài đủ mọi workspace: backend dùng pg và @prisma/adapter-pg được khai báo ở frontend
RUN npm ci

# ── Build ──────────────────────────────────────────────────────────────────
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# prisma.config.ts đọc DATABASE_URL khi nạp cấu hình; lúc build chỉ cần một giá trị giả
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN npx prisma generate --schema=backend/prisma/schema.prisma
RUN npm run build -w backend

# ── Chạy ───────────────────────────────────────────────────────────────────
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 expressjs

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
# Cả thư mục backend: dist, prisma (migrations), scripts, seed-data và node_modules riêng nếu npm tạo ra
COPY --from=builder /app/backend ./backend

USER expressjs

EXPOSE 5000
ENV PORT=5000

# Cập nhật cấu trúc database, nhập dữ liệu ban đầu nếu database trống, rồi chạy API
CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && node backend/scripts/import-data.mjs && node backend/dist/index.js"]
