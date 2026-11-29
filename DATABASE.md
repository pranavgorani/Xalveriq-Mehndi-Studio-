# Database Schema & Relationships

The database schema is defined in `supabase/migrations/20261129135647_studio_operations.sql`. All tables enforce Row-Level Security (RLS), `studio_id` tenant scoping, `created_at`/`updated_at` triggers, and revoke public/anon/authenticated direct access in favour of server-side `service_role` RPCs and queries.

```mermaid
erDiagram
    studios ||--o{ profiles : has
    studios ||--o{ artists : employs
    studios ||--o{ customers : serves
    studios ||--o{ designs : owns
    studios ||--o| pricing_rules : configures
    customers ||--o{ leads : submits
    customers ||--o{ consent_records : grants
    leads ||--o| bookings : converts_to
    artists ||--o{ bookings : assigned
    artists ||--o{ availability : schedules
    bookings ||--o{ booking_items : includes
    customers ||--o{ quotations : receives
    quotations ||--o{ quotation_items : contains
    customers ||--o{ notifications : receives
```

## Key Protections & Constraints
- **Double-Booking Prevention**: `bookings` uses a PostgreSQL `btree_gist` exclusion constraint (`exclude using gist (artist_id with =, tstzrange(starts_at, reserved_until, '[)') with &&) where (status <> 'Cancelled')`).
- **Timezone Consistency**: `studio_slots` and `studio_submit` evaluate all dates and working hours in `Asia/Kolkata`.
- **Idempotency**: `submission_keys` ensures duplicate submissions with the same `requestId` return the original response without creating duplicate leads or bookings.
- **Private Gallery Storage**: `studio-gallery` bucket is private (`public = false`, 2 MB limit, WebP/JPEG/PNG only) and accessed via 1-hour signed URLs.
