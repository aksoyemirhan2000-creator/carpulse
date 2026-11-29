create table if not exists public.external_forum_sources (
  id uuid primary key default gen_random_uuid(),
  source_site text not null unique,
  base_url text not null,
  robots_url text not null,
  terms_url text not null,
  robots_status text not null default 'unverified' check (robots_status in ('unverified','allowed','disallowed')),
  terms_status text not null default 'unverified' check (terms_status in ('unverified','approved','prohibited')),
  robots_checked_at timestamptz,
  terms_checked_at timestamptz,
  discovery_url text,
  discovery_type text check (discovery_type in ('rss','sitemap','listing')),
  fetch_enabled boolean not null default false,
  user_agent text,
  last_checked_at timestamptz,
  last_error text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint external_forum_sources_fetch_gate check (
    fetch_enabled = false or (robots_status='allowed' and terms_status='approved'
      and robots_checked_at is not null and terms_checked_at is not null
      and discovery_url is not null and discovery_type is not null)
  )
);
create table if not exists public.external_forum_records (
  id uuid primary key default gen_random_uuid(),
  source_type text not null default 'external_forum' check (source_type='external_forum'),
  source_id uuid references public.external_forum_sources(id) on delete set null,
  source_site text not null,
  source_url text not null unique,
  source_published_at timestamptz,
  fetched_at timestamptz not null default now(),
  title text not null check (length(trim(title)) between 4 and 240),
  summary text not null check (length(trim(summary)) between 20 and 700),
  category text not null check (category in ('Motor','Şanzıman','Elektrik / Elektronik','Soğutma','Fren','Süspansiyon','Kaporta / İç trim','Diğer')),
  brand_id uuid references public.brands(id) on delete set null,
  model_id uuid references public.vehicle_models(id) on delete set null,
  engine_id uuid references public.vehicle_variants(id) on delete set null,
  model_year_from integer check (model_year_from between 1886 and 2100),
  model_year_to integer check (model_year_to between 1886 and 2100),
  mileage_km integer check (mileage_km between 0 and 2000000),
  match_confidence text not null default 'none' check (match_confidence in ('high','medium','low','none')),
  status text not null default 'pending_review' check (status in ('pending_review','published','rejected','removed')),
  review_notes text,
  link_status text not null default 'unchecked' check (link_status in ('unchecked','ok','needs_check','removed')),
  last_link_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint external_forum_year_order check (model_year_from is null or model_year_to is null or model_year_to >= model_year_from),
  constraint external_forum_match_integrity check (
    (match_confidence='none' and brand_id is null and model_id is null and engine_id is null)
    or match_confidence<>'none'
  )
);
create index if not exists external_forum_records_published_vehicle_date_idx on public.external_forum_records (model_id, source_published_at desc) where status='published';
create index if not exists external_forum_records_review_idx on public.external_forum_records (status, match_confidence, category, fetched_at desc);
create index if not exists external_forum_records_source_idx on public.external_forum_records (source_id, fetched_at desc);
alter table public.external_forum_records enable row level security;
alter table public.external_forum_sources enable row level security;
drop policy if exists "Public can read published external forum records" on public.external_forum_records;
create policy "Public can read published external forum records" on public.external_forum_records for select to anon, authenticated using (status='published');
drop policy if exists "No public source registry access" on public.external_forum_sources;
create policy "No public source registry access" on public.external_forum_sources for select to anon, authenticated using (false);
grant select on public.external_forum_records to anon, authenticated;
revoke insert, update, delete on public.external_forum_records from anon, authenticated;
revoke all on public.external_forum_sources from anon, authenticated;
create or replace function public.external_forum_touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end; $$;
drop trigger if exists external_forum_records_touch_updated_at on public.external_forum_records;
create trigger external_forum_records_touch_updated_at before update on public.external_forum_records for each row execute function public.external_forum_touch_updated_at();
drop trigger if exists external_forum_sources_touch_updated_at on public.external_forum_sources;
create trigger external_forum_sources_touch_updated_at before update on public.external_forum_sources for each row execute function public.external_forum_touch_updated_at();
