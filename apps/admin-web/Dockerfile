# Stage 1: Build
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/config/package.json ./packages/config/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY apps/admin-web/package.json ./apps/admin-web/package.json

RUN corepack enable && pnpm install --frozen-lockfile

COPY packages/config/src ./packages/config/src
COPY packages/shared/src ./packages/shared/src
COPY apps/admin-web/src ./apps/admin-web/src
COPY apps/admin-web/tsconfig.json ./apps/admin-web/tsconfig.json
COPY apps/admin-web/vite.config.ts ./apps/admin-web/vite.config.ts

RUN pnpm --filter @parapanteri/admin-web build

# Runtime image
FROM node:22-alpine AS runtime

RUN addgroup -S app && adduser -S app -G app

WORKDIR /app

COPY --from=builder /app/apps/admin-web/dist ./dist

ENV NODE_ENV=production

EXPOSE 4173

CMD ["pnpm", "--filter", "@parapanteri/admin-web", "preview", "--host", "0.0.0.0"]