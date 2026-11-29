# Changelog

## [2.0.0] - 2026-11-29 (Branch: `feature/xalveriq-mehndi-v2`)

### Added
- **Editorial UI & Authentic Photography**: Upgraded `index.html` and `studio.css` with authentic licensed mehndi photography in `assets/photography/`, SVG brand mark (`assets/brand-mark.svg`), SVG icon sprite (`assets/icons.svg`), About & Services overview, and Aftercare Guide.
- **Filterable Portfolio Gallery**: Added `gallery.js` and `assets/references.json` supporting 9 categories (Bridal, Arabic, Minimal, Indo-Arabic, Engagement, Feet, Festival, Portrait, Preparation) with keyword search and safe DOM rendering.
- **Virtual Mehndi Try-On**: Added `client/creative.js` and vector overlays (`client/overlays/{bridal,arabic,minimal}.svg`) for on-device hand photo alignment, scaling, rotation, opacity, PNG export, and estimate attachment.
- **AI Design Consultant, Image Scanner & Concierge**: Integrated `server/ai.cjs` and upgraded `mood.js` with EXIF-stripping JPEG preparation, explicit consent controls, strict JSON schema validation, and deterministic offline fallbacks.
- **Backend API & Database Layer**: Added `api/index.js`, `server/http.cjs`, `server/data.cjs`, `server/messaging.cjs`, `server/pdf.cjs`, `server/public.cjs`, and `supabase/migrations/20261129135647_studio_operations.sql`.
- **Admin Operations Console & Policies**: Added `admin.html`, `client/admin.js`, and `policies.html`.
- **Testing & Build**: Added `tests/unit.cjs`, `tests/e2e-v2.cjs`, `build.cjs`, `vercel.json`, `sitemap.xml`, `robots.txt`, and `.env.example`.
