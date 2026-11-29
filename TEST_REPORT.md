# Test Report

Executed on `2026-11-29` on branch `feature/xalveriq-mehndi-v2`.

## 1. Unit & API Integration Tests (`node --test tests/unit.cjs`)
- **Result**: 8 / 8 passed (0 failed, 0 skipped).
- **Coverage**:
  - Canonical pricing totals (`₹5,625` and `₹7,688`)
  - Mixed-group pricing with single travel charge (`₹18,432 + ₹3,500 = ₹21,932`)
  - Guest count & pricing rule validation errors
  - AI JSON schema conformance (`conforms`) and consent enforcement
  - `validatedImage` JFIF JPEG validation and non-JPEG rejection
  - Searchable `%PDF-1.4` quotation generation
  - WhatsApp HMAC-SHA256 webhook signature verification
  - HTTP handler `/api/config`, `/api/designs`, `/api/quotes`, `/api/quotes/pdf` mismatch `409`, and `/api/admin/analytics` auth guard

## 2. Core Regression & Accessibility Suite (`node checks.cjs` / `node tests/smoke.cjs`)
- **Result**: Passed at `390px` and `1440px` viewports.
- **Verified**: Keyboard menu navigation and focus restoration, gallery modal dialog and Escape focus restoration, keyboard handoff to Style Finder, natural-language matching (`Engagement` + `Arabic Florals`), `Xalveriq-artist-brief.txt` download, past-date rejection, guest bounds (`0`, `51`), canonical `₹5,625` and `₹7,688` totals, stale quote invalidation, edited WhatsApp handoff, on-device mood board matching & privacy, and all 6 FAQ topics.

## 3. Extended v2 E2E & Multi-Viewport Suite (`node tests/e2e-v2.cjs`)
- **Result**: Passed across `360px`, `390px`, `768px`, `1024px`, `1440px`, and `1920px`.
- **Verified**: Zero horizontal overflow, zero runtime exceptions, zero 4xx/5xx HTTP responses, portfolio category filtering and search, virtual try-on controls & reset, mixed-group calculation (`₹17,116`), `policies.html`, `admin.html` offline state, and screenshot captures in `evidence/after/`.

## 4. Production Build (`node build.cjs`)
- **Result**: Passed (`Prepared 30 public files in dist.`).
