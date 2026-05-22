# Stage 1: Build
FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/config/package.json ./packages/config/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/bot/package.json ./apps/bot/package.json
COPY apps/worker/package.json ./apps/worker/package.json
COPY apps/admin-web/package.json ./apps/admin-web/package.json

RUN corepack enable && pnpm install --frozen-lockfile

# Copy source
COPY packages/config/src ./packages/config/src
COPY packages/db/src ./packages/db/src
COPY packages/db/prisma ./packages/db/prisma
COPY packages/shared/src ./packages/shared/src
COPY apps/api/src ./apps/api/src
COPY apps/api/tsconfig.json ./apps/api/tsconfig.json

RUN pnpm --filter @parapanteri/api build

# Runtime image
FROM node:22-alpine AS runtime

RUN addgroup -S app && adduser -S app -G app

WORKDIR /app

COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/packages/db/prisma ./prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client

RUN corepack enable && pnpm install --frozen-lockfile --prod

COPY --chown=app:app . .

USER app

EXPOSE 8100

ENV NODE_ENV=production
ENV API_PORT=8100

CMD ["node", "dist/index.js"]