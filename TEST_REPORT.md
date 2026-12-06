# Test Report (v3.0.0)

Executed on `2026-12-06` on branch `feature/xalveriq-immersive-upgrade`.

## 1. Production Build (`node build.cjs`)
- **Result**: Passed (`Prepared 41 public files in dist.`).

## 2. Unit & API Integration Tests (`node --test tests/unit.cjs`)
- **Result**: **8 / 8 passed** (0 failed, 0 skipped).
- Covers canonical `₹5,625` and `₹7,688` pricing, mixed-group single-travel calculation (`₹21,932`), validation guards, AI schema conformance (`conforms`), `validatedImage` JFIF JPEG parser, `%PDF-1.4` quotation generation, WhatsApp HMAC-SHA256 webhook verification, and `/api/*` endpoints.

## 3. Core Regression & Accessibility Suite (`node checks.cjs`)
- **Result**: **Passed** at `390px` and `1440px`.
- Covers keyboard navigation, dialog focus restoration, brief download, `₹5,625` & `₹7,688` totals, stale quote invalidation, WhatsApp draft handoff, mood board privacy, and FAQ.

## 4. Immersive v3 E2E & Multi-Viewport Suite (`node tests/e2e-v3.cjs`)
- **Result**: **Passed** across `320px`, `375px`, `390px`, `430px`, `768px`, `1024px`, `1440px`, and `1920px`.
- Verified zero horizontal overflow, zero runtime exceptions, zero 4xx/5xx responses, WebGL2 3D hero & hand studio, Design Lab procedural SVG generation & Customer Portal sync, Motif Creator add/undo, Stain Visualizer timeline, Wedding Planner schedule, and screenshot captures in `evidence/v3/`.
