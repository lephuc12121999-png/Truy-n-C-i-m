# Truyện Cõi Âm — starter backend

This is a **development scaffold**, not a production-ready complete website.
It includes a Node.js/Express webhook receiver, MySQL schema, order creation sample,
SePay HMAC-SHA256 verification, and duplicate-transaction protection.

## Requirements
- Node.js 18+
- MySQL 5.7+ (or compatible MariaDB)
- Public HTTPS URL for production webhook

## Setup
1. Install dependencies: `npm install`
2. Create the database using `mysql < sql/schema.sql`
3. Copy `.env.example` to `.env` and fill database, bank QR and SePay webhook secret values.
4. Start locally: `npm run dev`
5. Test health: `http://localhost:3000/health`

## SePay Dashboard
Create a webhook:
- Event: money in only
- Content-Type: application/json
- Authentication: HMAC-SHA256
- URL after deployment: `https://YOUR_DOMAIN/webhook/sepay`
- Select the bank account linked to your SePay account.
- Enable automatic retry for non-2xx responses.

Save the generated Secret Key directly in the hosting provider's environment variables
as `SEPAY_WEBHOOK_SECRET`. Do not commit `.env`, share the secret in chat, or put it in frontend code.

## Important before production
This scaffold intentionally does NOT yet include:
- Registration/login, password reset, session/JWT security
- Admin panel, story/chapter CMS, comments, reading history
- A real authenticated order-creation flow (the sample accepts `userId` from request body)
- Order status polling endpoint and customer payment page
- Rate limiting, CSRF/origin controls, full audit/admin tools
- Reconciliation job for missed webhook events
- Production database backups, monitoring and deployment configuration

Do not expose `/api/orders` publicly until it is connected to authenticated users.
Do not use this scaffold to accept real customer payments until the missing production controls
and end-to-end tests are completed.

## VIP policy
- `vip_month`: 39,000 VND / 30 days
- `vip_year`: 299,000 VND / 365 days

The webhook validates signature, rejects stale timestamps, checks incoming transfers,
matches the unique payment code and exact amount, then extends VIP. Duplicate SePay
transaction IDs are ignored using a database unique constraint.
