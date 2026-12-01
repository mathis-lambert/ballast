# Deployment

Ballast's production stack is `compose.yaml`: the app, PostgreSQL 17 and a backup service. Images build for `linux/amd64` and `linux/arm64` (a Raspberry Pi 4/5 works; PDF rendering takes about a second there).

## 1. Configure

```bash
cp .env.example .env
openssl rand -hex 24          # → POSTGRES_PASSWORD
openssl rand -hex 24          # → SETUP_TOKEN
```

Set `APP_URL` to the public HTTPS address: it's required in production (the app refuses to start without it), because the OAuth issuer and token audience must never come from request headers. Leave `COOKIE_SECURE` unset (secure cookies on).

Rate limiting reads the client address that your proxy appends to `X-Forwarded-For` (or `X-Real-IP` if it sets one). With a single proxy in front (the usual case) keep `TRUSTED_PROXY_HOPS=1`; don't expose port 3000 directly to the internet.

## 2. Start

```bash
docker compose up -d --build        # or set BALLAST_IMAGE to a published image and drop --build
docker compose ps                   # app becomes healthy once migrations ran
```

Migrations run automatically at startup. The app listens on `127.0.0.1:3000` only.

Each GitHub release publishes a multi-arch image (linux/amd64, linux/arm64): `ghcr.io/mathis-lambert/ballast:<version>`, plus `latest`. Set `BALLAST_IMAGE` to one to skip the local build.

## 3. Reverse proxy (HTTPS)

Any proxy works. With Traefik on an external `proxy` network, add to the `app` service (and remove its `ports`):

```yaml
    networks: [default, proxy]
    labels:
      - traefik.enable=true
      - traefik.docker.network=proxy
      - traefik.http.routers.ballast.rule=Host(`ballast.example.com`)
      - traefik.http.routers.ballast.entrypoints=websecure
      - traefik.http.routers.ballast.tls.certresolver=letsencrypt
      - traefik.http.services.ballast.loadbalancer.server.port=3000
networks:
  proxy:
    external: true
```

The app sets its own security headers. The proxy must pass `X-Forwarded-For` (used for login rate limiting) and keep the `Host`/`Origin` headers intact (server actions compare them).

With Caddy: `ballast.example.com { reverse_proxy 127.0.0.1:3000 }`.

## 4. First login

Open `https://ballast.example.com/setup`, enter the `SETUP_TOKEN`, create the account. Then remove `SETUP_TOKEN` from `.env` and `docker compose up -d` again.

Fill in **Settings → Business** (identity, VAT number, bank account), add clients, and if you invoiced before with another tool, use **Invoices → Record existing** for those invoices first so the numbering continues after them. Check **Settings → Invoicing** shows the expected next number.

## 5. Updates

```bash
git pull && docker compose up -d --build     # or pull a new image tag
```

Migrations are forward-only and transactional. Take a backup before upgrading (`docker compose exec backup /bin/sh /backup.sh once`).

## CI

`.github/workflows/ci.yml` runs type checks, lint, unit tests and the PostgreSQL integration suite, then builds a multi-arch image and pushes it to GHCR on `main`. Deploying from CI to a server is left to your setup (e.g. SSH + `docker compose pull && up -d`).

## Operations

- Health: `GET /api/health` → `{"status":"ok"}` (used by the Docker healthcheck).
- Logs: `docker compose logs app`. They never contain query parameters or personal data.
- Telemetry: none. `NEXT_TELEMETRY_DISABLED=1` is set in the image.
