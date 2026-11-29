# API Documentation

All endpoints are served via `api/index.js` (`server/http.cjs`) and routed through `vercel.json` (`/api/:path*`).

## Public Endpoints

### `GET /api/config`
Returns feature availability flags (`consult`, `concierge`, `vision`, `database`, `admin`, `whatsappNumber`). Never exposes API keys or secrets.

### `GET /api/designs`
Returns the combined list of built-in licensed catalogue designs (`shared/catalogue.js`) and active studio-uploaded designs from `designs` (with 1-hour signed Storage URLs).

### `GET /api/pricing`
Returns active `pricing_rules` from Supabase, or deterministic defaults from `shared/pricing.js`.

### `POST /api/quotes`
Calculates an itemised quotation using `shared/pricing.js`.
- **Body**: `{ items: [{ coverage, occasion, style, people }], travel, reference? }`
- **Response**: `{ items, subtotal, travelFee, total, minutes, validDays, reference, status: "Estimate" }`

### `POST /api/quotes/pdf`
Generates a downloadable `application/pdf` quotation document (`server/pdf.cjs`). Rejects with `409` if `expectedTotal` no longer matches authoritative pricing.

### `GET /api/availability?date=YYYY-MM-DD`
Queries `studio_slots` in `Asia/Kolkata` timezone for active artists, excluding weekly off-hours, blocked dates, and active bookings.

### `POST /api/enquiries` & `POST /api/bookings`
Records a customer enquiry (`leads` + `customers` + `consent_records`) and optional appointment request (`bookings` with `status: "Requested"`). Uses `requestId` for idempotency and requires `consent: true`.

## AI Endpoints (Consent-Gated, Rate-Limited: 12 req/min)

### `POST /api/ai/consult`
Accepts `{ consent: true, language, messages }`. Returns structured JSON recommendation grounded in `StudioCatalogue` and `StudioPricing`.

### `POST /api/ai/analyze-image`
Accepts `{ consent: true, image }` (base64 JFIF JPEG ≤ 512 KB, ≤ 1200px, EXIF stripped). Returns extracted motifs, placement, coverage, confidence, and top 3 catalogue matches.

### `POST /api/ai/concierge`
Classifies customer questions into approved studio topics or knowledge-base answers and queries live availability when an ISO date is mentioned.

## Webhook & Automation Endpoints

### `GET / POST /api/webhooks/whatsapp`
- `GET`: Verifies `hub.verify_token` (`WHATSAPP_WEBHOOK_VERIFY_TOKEN`).
- `POST`: Validates `X-Hub-Signature-256` (`WHATSAPP_APP_SECRET`), processes `STOP`/`UNSUBSCRIBE` opt-outs, and updates notification delivery statuses.

### `POST /api/jobs/notifications`
Protected by `Authorization: Bearer <CRON_SECRET>`. Claims pending opted-in notifications via `studio_claim_notifications` and dispatches approved WhatsApp templates.

## Admin Endpoints (`HttpOnly` Cookie or Bearer Auth + `profiles` Role Check)

- `POST /api/admin/login` & `POST /api/admin/logout`
- `GET /api/admin/analytics`
- `GET /api/admin/bookings` & `PATCH /api/admin/bookings/:id`
- `GET /api/admin/customers` & `PATCH /api/admin/customers/:id`
- `GET / POST /api/admin/quotations`
- `PUT /api/admin/pricing`
- `GET / POST / DELETE /api/admin/designs` & `POST /api/admin/images`
- `GET / POST / DELETE /api/admin/knowledge` & `PATCH /api/admin/ai-features`
- `POST /api/admin/availability`
