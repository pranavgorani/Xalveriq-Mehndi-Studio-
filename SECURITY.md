# Security & Privacy Controls

## 1. Content Security Policy & HTTP Headers (`vercel.json`, `server/public.cjs`)
- `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data: https://*.supabase.co; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; font-src 'self'; worker-src 'self' blob:`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: no-referrer`
- `Permissions-Policy: geolocation=(), camera=(), microphone=()`

## 2. Authentication & Authorization
- Admin routes (`/api/admin/*`, `/api/bookings/:id`) require a valid Supabase Auth session (`HttpOnly; SameSite=Strict` cookie or Bearer token) AND an active `owner` or `manager` row in `public.profiles` for the configured `STUDIO_ID`.
- Direct database access from `anon` and `authenticated` roles is revoked on all tables; all operations run through validated server-side endpoints.

## 3. Input Validation, XSS, and Prompt Injection
- All frontend dynamic rendering uses `document.createElement` and `textContent` instead of `innerHTML`.
- Request bodies enforce strict size limits (32 KB JSON, 560 KB AI image, 1.8 MB admin image), `Origin` verification, and `application/json` content-type checks.
- AI prompts treat customer text and images as untrusted data and enforce strict JSON Schema validation (`conforms`).

## 4. Image Privacy & Webhook Security
- Customer mood board and virtual try-on images are processed on-device via `<canvas>` and are never stored in Supabase Storage.
- WhatsApp webhooks verify `X-Hub-Signature-256` with `crypto.timingSafeEqual`.
- Rate limiting is enforced per IP and endpoint (`12/min` for AI and login, `120/min` for general writes).
