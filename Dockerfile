# syntax=docker/dockerfile:1.7
# Multi-arch (linux/amd64, linux/arm64). Chromium comes from Debian for PDF rendering.

FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS build
WORKDIR /app
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 SKIP_MIGRATIONS=true
RUN npm run build

FROM node:24-bookworm-slim AS runtime
LABEL org.opencontainers.image.title="Ballast" \
      org.opencontainers.image.description="Invoices, payments and declarations for independents, held steady on your own server." \
      org.opencontainers.image.licenses="AGPL-3.0-only"
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-liberation ca-certificates tini \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd -r -g 1001 ballast && useradd -r -u 1001 -g ballast -d /app ballast \
 && mkdir -p /data && chown ballast:ballast /data
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATA_DIR=/data \
    MIGRATIONS_DIR=/app/drizzle \
    CHROMIUM_PATH=/usr/bin/chromium \
    CHROMIUM_NO_SANDBOX=true \
    # The root filesystem is read-only in compose: Chromium's profile and caches live in /tmp.
    HOME=/tmp \
    XDG_CONFIG_HOME=/tmp/.config \
    XDG_CACHE_HOME=/tmp/.cache
COPY --from=build --chown=ballast:ballast /app/.next/standalone ./
COPY --from=build --chown=ballast:ballast /app/.next/static ./.next/static
COPY --from=build --chown=ballast:ballast /app/public ./public
COPY --from=build --chown=ballast:ballast /app/drizzle ./drizzle
# Output tracing misses files playwright-core reads at runtime (browsers.json…): ship it whole.
COPY --from=build --chown=ballast:ballast /app/node_modules/playwright-core ./node_modules/playwright-core
USER ballast
EXPOSE 3000
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["tini", "--"]
CMD ["node", "server.js"]
