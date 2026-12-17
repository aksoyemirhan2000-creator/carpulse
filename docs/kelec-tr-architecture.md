# Kelec TR inside CARPULSE infrastructure

Kelec TR is mounted at `/kelec-tr/` and shares the existing GitHub repository, Vercel deployment and Supabase project. Its database objects use the `kelec_` prefix; the migration is additive and does not alter CARPULSE tables or policies.

## Identity and isolation
- Supabase Auth identifies each account.
- Every Kelec vehicle and provider connection row has a `user_id` foreign key to `auth.users`.
- Row Level Security compares `user_id` with `auth.uid()`.
- Telemetry has a composite foreign key `(vehicle_id,user_id)` to ensure snapshots cannot be associated with another user's vehicle.
- Telemetry writes are not granted to browser clients; a trusted provider sync service will write them after official API access is approved.

## Secrets
- Browser receives only the Supabase URL and publishable/anon key from `/api/kelec/config`.
- Never expose `SUPABASE_SERVICE_ROLE_KEY`.
- Never ask users for My Renault passwords or one-time verification codes.
- Provider credentials/tokens are not implemented or stored. Add an encrypted server-side token vault only after Renault/Mobilize documents the supported consent and token flow.

## Deploy
Set Vercel environment variables `SUPABASE_URL` and `SUPABASE_ANON_KEY` (publishable/anon key only). Existing CARPULSE env vars remain unchanged. Apply `supabase/migrations/202612170001_kelec_tr_isolated.sql` to the existing Supabase project, then configure Supabase Auth email redirect URLs to include the deployed `/kelec-tr/` URL.

## Current scope
Passwordless email sign-in, personal garage CRUD, responsive PWA shell. Renault live telemetry and control remain unavailable until official API access and user-consent integration are in place.
