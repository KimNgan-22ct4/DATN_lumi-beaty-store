# frontend/Dockerfile
FROM node:20-alpine AS base

# ── Install dependencies only when needed ──────────────────────────────────
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Sao chép file cấu hình monorepo để cài đặt package
COPY package.json package-lock.json* ./
COPY frontend/package.json ./frontend/
COPY backend/package.json ./backend/
RUN npm ci

# ── Build stage ─────────────────────────────────────────────────────────────
FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/frontend/node_modules ./frontend/node_modules
COPY . .

# Khai báo các biến build-time cho Next.js
ARG DATABASE_URL
ARG AUTH_SECRET
ARG NEXT_PUBLIC_BASE_URL
ENV DATABASE_URL=$DATABASE_URL
ENV AUTH_SECRET=$AUTH_SECRET
ENV NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL
ENV NEXT_TELEMETRY_DISABLED=1

# Khởi tạo Prisma client cho Frontend
RUN npx prisma generate --schema=backend/prisma/schema.prisma

# Build Next.js
RUN npm run build -w frontend

# ── Production runner ────────────────────────────────────────────────────────
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Sao chép tệp public và các asset tĩnh
COPY --from=builder /app/frontend/public ./frontend/public

# Cấu hình thư mục cache cho Next.js
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Sao chép standalone build từ Next.js
COPY --from=builder --chown=nextjs:nodejs /app/frontend/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/frontend/.next/static ./frontend/.next/static
COPY --from=builder /app/backend/prisma ./backend/prisma

USER nextjs

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Output standalone của monorepo sẽ lưu server.js tại frontend/server.js
CMD ["node", "frontend/server.js"]
