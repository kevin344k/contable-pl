# syntax=docker/dockerfile:1

FROM node:20-bookworm-slim AS base
RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Dependencias de producción + desarrollo (para compilar)
FROM base AS deps
COPY package.json package-lock.json ./
COPY scripts ./scripts
RUN npm ci

# Build de Next.js
FROM base AS builder
ENV NODE_OPTIONS="--max-old-space-size=1024"
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Herramientas ligeras: Prisma CLI + tsx (migrar, sembrar, crear usuarios)
FROM base AS tools
RUN npm install --no-audit --no-fund --omit=dev \
  prisma@6.19.3 @prisma/client@6.19.3 tsx@4.23.16 bcryptjs@3.0.3
COPY prisma ./prisma
COPY lib ./lib
COPY tsconfig.json ./tsconfig.json
RUN npx prisma generate
CMD ["npx", "prisma", "migrate", "deploy"]

# Imagen final, mínima, sin código fuente ni devDependencies
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma/client ./node_modules/@prisma/client

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
