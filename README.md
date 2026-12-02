# Tiz Pay

A full-stack wallet dashboard starter built with React, FastAPI, and PostgreSQL.

## Run with Docker

Requirements: Docker and Docker Compose.

Compose starts PostgreSQL, the FastAPI API, and the Vite development server.
The API and frontend source directories are mounted into their containers, so
code changes are picked up during development. PostgreSQL data is kept in the
`postgres_data` volume; `docker compose down` preserves it, while
`docker compose down -v` removes it.

From the repository root, generate a signing key once and save it in the
git-ignored `.env` file. Keep this value private and reuse it when restarting
the same environment:

```powershell
$env:JWT_SECRET_KEY = (python -c "import secrets; print(secrets.token_urlsafe(32))")
"JWT_SECRET_KEY=$env:JWT_SECRET_KEY" | Set-Content -Encoding ascii .env
```

Also set a separate database password in `.env`:

```powershell
"POSTGRES_PASSWORD=$([guid]::NewGuid().ToString('N'))" | Add-Content -Encoding ascii .env
```

```powershell
docker compose up --build
```

Open the dashboard at http://localhost:5173, the API docs at
http://localhost:8000/docs, and the API health check at
http://localhost:8000/health. Both ports are bound to localhost. Create an
account to get a private wallet. Password-reset emails require the
`SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM`
environment variables; `SMTP_USE_SSL=true` enables implicit TLS. Without SMTP
configuration, password-reset email cannot be sent.

The Compose PostgreSQL credentials are for local development only. Do not
expose this setup publicly or reuse those credentials in production.

Authentication rate limits use the direct client address by default and ignore
`X-Forwarded-For`. If the API is behind a reverse proxy, set `TRUSTED_PROXY_IPS`
to a comma-separated list of that proxy's IP addresses or CIDR ranges. Configure
this only when the proxy sanitizes or appends `X-Forwarded-For`. Rate-limit
counters are bounded and expire, but are process-local; multi-worker or
multi-instance deployments should also enforce shared rate limits at a trusted
edge.

## Run locally

SQLite is used by default; add `DATABASE_URL` to the root `.env` file if you
want to use PostgreSQL instead.

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn --env-file ..\.env app.main:app --reload
```

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

The frontend reads `VITE_API_URL` (default `http://localhost:8000`).

## API

- `POST /api/auth/signup` creates an account and private, empty wallet.
- `POST /api/auth/login` returns a bearer access token.
- `GET /api/auth/me` returns the signed-in account.
- `PATCH /api/auth/email` changes the signed-in account email after confirming the current password.
- `PATCH /api/auth/password` changes the password after confirming the current password and invalidates existing sessions.
- `DELETE /api/auth/account` deletes the signed-in account and its wallet data after confirming the current password.
- `POST /api/deposits` adds simulated funds to the signed-in wallet.
- `PATCH /api/account` updates the signed-in account name, wallet display name, and currency.
- `POST /api/auth/password-reset` requests a one-time email link.
- `POST /api/auth/password-reset/confirm` consumes the link and changes the password.
- `GET /api/overview`, `GET /api/transactions`, `POST /api/transfers`, and
  `POST /api/deposits` require `Authorization: Bearer <access_token>` and
  operate only on that account's wallet.
- `GET /health` is a lightweight liveness check.

This starter is for local development, not a production payment system.
Although accounts and API authentication are implemented, deposits only create
simulated funds; the app has no payment processor, HTTPS deployment guidance,
or production-grade financial controls. Do not use it for real funds or
sensitive data.