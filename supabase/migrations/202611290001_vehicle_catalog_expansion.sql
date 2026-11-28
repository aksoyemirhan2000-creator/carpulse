-- CARPULSE vehicle catalog expansion
-- Safe additive migration: preserves all existing rows and columns.
-- Source attribution is stored with imported catalog records.

create table if not exists public.vehicle_catalog_sources (
  id uuid primary key default gen_random_uuid(),
  source_name text not null,
  source_url text,
  license_name text,
  license_url text,
  attribution_text text,
  market_scope text,
  imported_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.vehicle_variants
  add column if not exists generation_name text,
  add column if not exists body_type text,
  add column if not exists displacement_cc integer,
  add column if not exists cylinders integer,
  add column if not exists power_hp numeric(8,2),
  add column if not exists power_kw numeric(8,2),
  add column if not exists torque_nm numeric(8,2),
  add column if not exists drivetrain text,
  add column if not exists zero_to_100_s numeric(6,2),
  add column if not exists top_speed_kmh integer,
  add column if not exists fuel_economy_combined_l100 numeric(6,2),
  add column if not exists source_id uuid references public.vehicle_catalog_sources(id) on delete set null,
  add column if not exists source_record_key text,
  add column if not exists verification_status text not null default 'unverified',
  add column if not exists last_verified_at timestamptz;

alter table public.vehicle_variants
  drop constraint if exists vehicle_variants_verification_status_check;

alter table public.vehicle_variants
  add constraint vehicle_variants_verification_status_check
  check (verification_status in ('unverified','source_listed','cross_checked','official'));

create index if not exists vehicle_variants_model_year_idx
  on public.vehicle_variants(model_id, year_from, year_to);
create index if not exists vehicle_variants_source_idx
  on public.vehicle_variants(source_id);
create index if not exists vehicle_catalog_sources_name_idx
  on public.vehicle_catalog_sources(source_name);

alter table public.vehicle_catalog_sources enable row level security;

drop policy if exists "Catalog sources are readable by everyone" on public.vehicle_catalog_sources;
create policy "Catalog sources are readable by everyone"
  on public.vehicle_catalog_sources for select
  to anon, authenticated using (true);

-- Catalog records are public reference data. No client-side write policy is added.
