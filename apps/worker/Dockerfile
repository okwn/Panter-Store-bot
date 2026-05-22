# Stage 1: Build
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/config/package.json ./packages/config/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY apps/worker/package.json ./apps/worker/package.json

RUN corepack enable && pnpm install --frozen-lockfile

COPY packages/config/src ./packages/config/src
COPY packages/db/src ./packages/db/src
COPY packages/db/prisma ./packages/db/prisma
COPY packages/shared/src ./packages/shared/src
COPY apps/worker/src ./apps/worker/src
COPY apps/worker/tsconfig.json ./apps/worker/tsconfig.json

RUN pnpm --filter @parapanteri/worker build

# Runtime image
FROM node:22-alpine AS runtime

RUN addgroup -S app && adduser -S app -G app

WORKDIR /app

COPY --from=builder /app/apps/worker/dist ./dist
COPY --from=builder /app/packages/db/prisma ./prisma

RUN corepack enable && pnpm install --frozen-lockfile --prod

COPY --chown=app:app . .

USER app

ENV NODE_ENV=production

CMD ["node", "dist/index.js"]