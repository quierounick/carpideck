# ============================================================
# Carpideck - Multi-stage Dockerfile
# Produces minimal production image (~100-150MB)
# ============================================================

# ---------- STAGE 1: DEPS ----------
# Install dependencies with package.json caching
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

# ---------- STAGE 2: BUILDER ----------
# Build Next.js + Prisma Client
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Prisma generate (needs schema + node_modules)
RUN npx prisma generate

# Build Next.js (generates .next/standalone via output: 'standalone')
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------- STAGE 3: RUNNER ----------
# Minimal runtime image
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Create non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

# Copy standalone server (minimal node_modules + server.js + chunks)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./

# Copy static files (not included in standalone)
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Prisma schema (needed for prisma client at runtime if using engines)
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/api/health').then(r => {if(!r.ok) process.exit(1)}).catch(() => process.exit(1))" || exit 1

CMD ["node", "server.js"]
