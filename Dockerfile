# Multi-stage production Dockerfile for KAKUTEI (Cloud Run / Docker)
FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies first for layer caching
COPY package.json package-lock.json* ./
RUN npm ci

# Copy application source and build frontend + Node API server bundle
COPY index.html tsconfig.json vite.config.ts server.ts ./
COPY public ./public
COPY src ./src

# Allow optional frontend build-time overrides (empty = same-origin for Web)
ARG VITE_API_BASE_URL=""
ARG VITE_SUPPORT_EMAIL=""
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_SUPPORT_EMAIL=${VITE_SUPPORT_EMAIL}

RUN npm run build && npm prune --omit=dev

# --- Production runtime image ---
FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080

COPY --from=builder --chown=node:node /app/package.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist

# Writable directory for quota/inquiry fallback storage
RUN mkdir -p /app/.data && chown -R node:node /app/.data

USER node
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" || exit 1

CMD ["node", "dist/server.cjs"]
