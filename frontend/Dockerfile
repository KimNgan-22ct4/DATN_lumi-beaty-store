# frontend/Dockerfile — build từ thư mục gốc monorepo
FROM node:22-alpine AS base

# ── Cài thư viện ───────────────────────────────────────────────────────────
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json package-lock.json* ./
COPY frontend/package.json ./frontend/
COPY backend/package.json ./backend/
RUN npm ci

# ── Build ──────────────────────────────────────────────────────────────────
FROM base AS builder
WORKDIR /app

# Lấy cả node_modules gốc lẫn node_modules riêng của workspace (nếu npm tạo ra)
COPY --from=deps /app ./
COPY . .

# Biến NEXT_PUBLIC_* được nhúng lúc build. DATABASE_URL lúc build chỉ là giá trị giả,
# các trang đọc database đều render lúc chạy. Bí mật (AUTH_SECRET...) chỉ đặt lúc chạy.
ARG DATABASE_URL=postgresql://build:build@localhost:5432/build
ARG NEXT_PUBLIC_BASE_URL=https://lumibeauty.zcloudviet.xyz
ARG NEXT_PUBLIC_BACKEND_API_URL=https://lumibeauty-api.zcloudviet.xyz
ENV DATABASE_URL=$DATABASE_URL
ENV NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL
ENV NEXT_PUBLIC_BACKEND_API_URL=$NEXT_PUBLIC_BACKEND_API_URL
ENV NEXT_TELEMETRY_DISABLED=1

RUN npx prisma generate --schema=backend/prisma/schema.prisma
RUN npm run build -w frontend

# ── Chạy ───────────────────────────────────────────────────────────────────
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=builder /app/frontend/public ./frontend/public
COPY --from=builder /app/frontend/.next/standalone ./
COPY --from=builder /app/frontend/.next/static ./frontend/.next/static

# Chạy bằng root để ghi được ảnh tải lên vào ổ bền /data do máy chủ gắn vào
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Output standalone của monorepo đặt server.js tại frontend/server.js
CMD ["node", "frontend/server.js"]
