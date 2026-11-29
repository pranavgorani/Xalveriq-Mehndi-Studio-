# Initial audit · 29 November 2026

The checkout began at `774bc2e` on `main`, tracking `origin/main`. One untracked, self-contained export, `Xalveriq (1).html`, belongs to the user. It is excluded from changes and deployment. Inspection covered every tracked source, test, document and image. The public reference URLs could not be fetched by the web reader. Baseline evidence is from the checkout.

## Working journeys

The buildless page uses inline CSS plus `studio.css`, classic scripts and a loopback Node static server. Three hardcoded collections open a native dialog. A word matcher builds a downloadable artist brief and sets estimate inputs. A 64-bin RGB histogram ranks two reference photos locally. The estimate invalidates on edits. Contact details populate a reviewable WhatsApp draft. The FAQ uses local rules. There are no third-party runtime dependencies, API, payment records, appointment calendar, authentication or persistent customer records.

## Evidence and risks

- Both `node tests/smoke.cjs` and `node checks.cjs` passed at 390 and 1440. Smoke invokes the same CDP suite. The suite exercises keyboard navigation, dialog focus, brief download, draft edits, past dates, guest limits and exact pricing. Retain the ₹5,625 and ₹7,688 regression cases.
- Baseline captures cover 360, 390, 768, 1024, 1440 and 1920 CSS pixels. No horizontal overflow or runtime exceptions were observed. `/favicon.ico` returned 404. The CTA wraps in the 360px header and the hero actions break across lines at 768px. Card alignment varies with content at tablet width.
- All four 627-square WebPs are generated references (448,840 bytes combined). No photographer, rights manifest or genuine owner portfolio accompanies the repository. Their resolution limits the desktop crop. The heading hierarchy and split composition are reusable. Gallery images lack meaningful alternatives, image dimensions and responsive variants. Navigation, metadata, policy information and service details need expansion.
- The browser supplies prices, reads its own timezone and can only prepare a message. It cannot reserve time or measure revenue. The static server allowlists paths. Catalogue HTML interpolation currently takes constant data and needs safe DOM construction before owner-supplied records are introduced. Uploads lack explicit type validation and decode limits. Palette extraction repeats for every reference on every match.
- Neither provider integrations, rate limits, deployment headers, authorization nor database constraints exist in the baseline. Preserve the original anchors, draft invalidation, keyboard controls and local-only upload behavior. Do not publish existing local exports, credentials, or the private operational modules as static files.
