# backend/Dockerfile
FROM node:20-alpine AS base

# ── Install dependencies only when needed ──────────────────────────────────
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Sao chép file cấu hình monorepo để cài đặt package
COPY package.json package-lock.json* ./
COPY backend/package.json ./backend/
RUN npm ci

# ── Build stage ─────────────────────────────────────────────────────────────
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/backend/node_modules ./backend/node_modules
COPY . .

# Generate Prisma client
RUN npx prisma generate --schema=backend/prisma/schema.prisma

# Build TypeScript sang JavaScript
RUN npm run build -w backend

# ── Production runner ────────────────────────────────────────────────────────
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 expressjs

# Sao chép các tệp cần thiết cho production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/backend/node_modules ./backend/node_modules
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/package.json ./backend/package.json
COPY --from=builder /app/backend/prisma ./backend/prisma

USER expressjs

EXPOSE 5000
ENV PORT=5000

CMD ["node", "backend/dist/index.js"]
