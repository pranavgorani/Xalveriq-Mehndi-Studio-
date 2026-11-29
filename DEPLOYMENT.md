# Deployment Guide (Vercel + Supabase)

## 1. Prerequisites
- Node.js `24.x`
- A Supabase project with PostgreSQL `btree_gist` extension enabled
- A Vercel project connected to `pranavgorani/Xalveriq-Mehndi-Studio-`

## 2. Database Setup
1. Apply `supabase/migrations/20261129135647_studio_operations.sql` via Supabase SQL Editor or `supabase db push`.
2. Create an owner account in Supabase Auth and insert a matching row in `public.profiles` (`role = 'owner'`, `studio_id = '00000000-0000-4000-8000-000000000001'`).
3. Add at least one artist row in `public.artists` and weekly working hours in `public.availability`.

## 3. Environment Variables
Configure the variables listed in `.env.example` in Vercel Project Settings:
- Required for database/admin/bookings: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STUDIO_ID`
- Optional for AI features: `AI_PROVIDER` (`gemini` or `openai`), `GEMINI_API_KEY` or `OPENAI_API_KEY`, `AI_MODEL`, `AI_VISION_MODEL`
- Optional for WhatsApp Cloud API: `STUDIO_WHATSAPP_NUMBER`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_GRAPH_VERSION`, `WHATSAPP_TEMPLATES`, `CRON_SECRET`
- Recommended: `APP_URL` (e.g. `https://awerfgb.vercel.app`)

## 4. Build & Preview
```bash
npm run build   # Prepares clean dist/ directory (30 public files)
npm test        # Runs unit tests + Chrome CDP smoke tests
```
Push to `feature/xalveriq-mehndi-v2` to trigger a Vercel Preview Deployment. Do not promote to production until verified.
