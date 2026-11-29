# AI Features & Deterministic Fallbacks

Xalveriq Mehndi Studio uses a **hybrid AI + deterministic** architecture so the application remains 100% functional offline or when external AI credentials are unconfigured.

```mermaid
flowchart TD
    A[Customer Input / Photo] --> B{AI Provider Configured & Consent Given?}
    B -- No --> C[Offline Deterministic Fallback]
    C --> C1[Keyword Style Matcher / 64-bin RGB Palette / Local FAQ]
    B -- Yes --> D[Serverless /api/ai/* Endpoint]
    D --> E[Strict JSON Schema + Untrusted-Input System Prompt]
    E --> F[Grounded in StudioCatalogue & StudioPricing]
    F --> G[Verified Response Returned]
```

## 1. AI Design Consultant (`POST /api/ai/consult`)
- **Capabilities**: Understands English, Hindi, Marathi, and Hinglish. Extracts occasion, coverage, guest count, travel tier, budget, motifs, and personalisation notes.
- **Grounding**: Constrained via `responseJsonSchema` / `json_schema` to valid `StudioCatalogue` keys. Pricing is always computed server-side by `shared/pricing.js` — never invented by the LLM.
- **Fallback**: Deterministic keyword scorer in `studio.js` + downloadable `Xalveriq-artist-brief.txt`.

## 2. AI Mehndi Image Scanner (`POST /api/ai/analyze-image`)
- **Privacy Controls**: Client resizes to ≤1200px and re-encodes via HTML5 `<canvas>` (stripping EXIF metadata). Server validates raw JFIF JPEG headers (`validatedImage`) and rejects metadata-bearing containers.
- **Explicit Consent**: Requires opt-in checkbox before sending image bytes to `/api/ai/analyze-image`.
- **Fallback**: On-device 64-bin RGB colour histogram matching in `mood.js` (explicitly labelled as colour matching).

## 3. Studio Concierge (`POST /api/ai/concierge`)
- **Capabilities**: Classifies questions into approved studio topics or owner-curated `knowledge` entries and checks live availability via `studio_slots`.
- **Fallback**: Local regex-based studio FAQ rules in `studio.js`.
