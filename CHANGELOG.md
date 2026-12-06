# Changelog

## [3.0.0] - 2026-12-06 (Branch: `feature/xalveriq-immersive-upgrade`)

### Added
- **Premium Light Theme & Editorial Redesign**: Warm ivory (`#FAF7F0`), champagne sand (`#EDE3D4`), antique gold (`#B89555`), muted sage (`#87977E`), rich henna brown (`#613D29`), deep charcoal (`#252923`), and heritage plum (`#412530`) in `studio.css`.
- **WebGL2 3D Hand & Bridal Showcase (`client/engine3d.js`)**: Real-time 3D articulated hand with gold bridal bangles and ring, 360° orbit/zoom/views, 5 skin tones, mehndi UV texture switching, personalized initials, before/after toggle, progressive application animation (Play/Pause/Replay/Speed), and hero Pause Motion control.
- **Live AR Virtual Try-On (`client/ar.js`)**: On-device camera stream with skin-region hand centroid tracking, front/back camera switch, palm/back mode, tracking confidence indicator, local PNG capture, and photo upload fallback.
- **Xalveriq AI Design Lab (`client/design-lab.js`, `/api/ai/generate-design`)**: Multi-panel natural-language concept generator with deterministic procedural SVG fallback, local saved concepts, 3D hand transfer, and booking integration.
- **Personalized Motif Creator (`client/motif-editor.js`)**: Interactive accessible SVG composer with lotus, peacock, mandala, elephant, vine, geometric border, custom initials/dates, mirror symmetry, undo/redo, and sanitized SVG/PNG export.
- **Henna Stain Visualizer (`client/stain-visualizer.js`)**: Interactive 0h → 6h → 24h → 48h oxidation timeline across 5 skin tones.
- **Wedding Mehndi Planner (`client/wedding-planner.js`) & Customer Portal (`client/customer-portal.js`)**: Deterministic artist allocation/schedule generator with printable export and local guest workspace.
- **White-Label Config (`shared/studio-config.js`)**: Centralized brand, palette, skin tones, stain stages, and feature toggles.

## [2.0.0] - 2026-11-29 (Branch: `feature/xalveriq-mehndi-v2`)
- Initial full-stack upgrade with Supabase SQL migration, serverless APIs, admin dashboard, PDF quotes, and multi-viewport test suites.
