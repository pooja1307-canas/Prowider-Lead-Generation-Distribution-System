# Prowider – Lead Generation & Automatic Distribution System

A Next.js + PostgreSQL mini-platform for customer enquiries, rule-based provider allocation, quota tracking, webhook simulation and operational testing.

## Features
- Public `/request-service` form with Zod API validation and database-level unique `(mobile, serviceId)` constraint.
- 3-service / 8-provider seed configuration.
- Exactly-three-provider allocation rules with mandatory providers, persistent rotation, monthly quota checks and pending reasons.
- PostgreSQL transaction-level advisory lock and serializable transaction isolation for allocation.
- Provider dashboard backed by PostgreSQL and polling refresh every 5 seconds.
- HMAC-SHA256 payment webhook verification and idempotent event IDs.
- Admin login and protected test tools.
- Notification outbox records and retry demonstration endpoint.

## Requirements
- Node.js 20+
- Docker Desktop
- npm

## Windows setup
```powershell
cd path\to\Prowider-Complete-Project
Copy-Item .env.example .env
docker compose up -d
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```
Open http://localhost:3000.

## Environment
Update `.env` before using the application:
- `DATABASE_URL`: PostgreSQL connection string.
- `ADMIN_EMAIL` / `ADMIN_PASSWORD`: admin credentials.
- `SESSION_SECRET`: long random session signing key.
- `WEBHOOK_SECRET`: webhook HMAC shared secret.
- `APP_URL`: application base URL.

Never commit `.env`.

## Routes
- `GET /` – landing page
- `GET /request-service` – public enquiry form
- `POST /api/leads` – validate, save and distribute a lead
- `GET /dashboard` – provider quota and lead dashboard
- `GET /api/dashboard` – dashboard JSON
- `GET /login` – admin login
- `POST /api/login` – admin session creation
- `GET /test-tools` – protected QA panel
- `POST /api/test-tools` – protected test operations
- `POST /api/subscribe` – create pending provider payment (admin only)
- `POST /api/webhook/payment-success` – signed payment event callback

## Distribution rules
Service 1: Provider 1 mandatory + 2 from 2/3/4.
Service 2: Provider 5 mandatory + 2 from 6/7/8.
Service 3: Providers 1 and 4 mandatory + 1 from 2/3/5/6/7/8.
A lead remains pending if all three assignments cannot be made. No quota is incremented until all provider assignments are selected. Database unique constraints prevent duplicate provider/lead assignment.

## Concurrency
The allocator acquires a PostgreSQL transaction-scoped advisory lock before checking quotas and rotating state. The allocation runs inside a serializable transaction. This serializes allocation decisions and keeps lead, assignment, usage and notification writes atomic. The unique constraints are a second line of defence.

## Webhook
The webhook reads the raw request body and checks `x-prowider-signature` as HMAC-SHA256 using `WEBHOOK_SECRET`. The event ID is unique, so a repeated event is ignored. Example signature generation is available in `src/lib/webhook.ts`. The webhook is a simulation, not a real payment gateway integration.

## Tests
```powershell
npm test
```
Tests currently cover HMAC verification. Database integration/concurrency tests should be run against a configured PostgreSQL instance before assessment.

## Deployment
Deploy the Next.js app to Vercel and provision managed PostgreSQL (for example, Neon or Supabase). Set all environment variables in the hosting dashboard, use `prisma migrate deploy` during deployment, and run the seed script once. Configure the webhook URL as `https://YOUR_DOMAIN/api/webhook/payment-success`.

## Known limitations / honest status
- No real email provider is configured; notification rows are created and the retry panel demonstrates outbox state handling only.
- Payment is a signed simulation, not a live gateway.
- The test-tools route is protected by a simple environment-configured admin credential; replace this with a production identity provider before public production use.
- Run the app against PostgreSQL and execute a full integration/concurrency test before claiming production readiness.
- A live demo URL is not included because deployment requires your hosting accounts and credentials.
