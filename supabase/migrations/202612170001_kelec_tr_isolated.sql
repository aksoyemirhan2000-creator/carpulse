-- Kelec TR: additive, namespace-isolated tables inside the shared CARPULSE project.
-- No CARPULSE table, policy, trigger, or existing record is modified.
create table if not exists public.kelec_vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'manual' check (provider in ('manual','renault')),
  provider_vehicle_id text,
  make text not null default 'Renault',
  model text not null check (length(trim(model)) between 1 and 100),
  model_year integer check (model_year is null or model_year between 1990 and 2035),
  nickname text check (nickname is null or length(nickname) <= 50),
  vin_last4 text check (vin_last4 is null or vin_last4 ~ '^[A-HJ-NPR-Z0-9]{4}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index if not exists kelec_vehicles_provider_ref_uidx
  on public.kelec_vehicles(user_id, provider, provider_vehicle_id)
  where provider_vehicle_id is not null;
create index if not exists kelec_vehicles_user_created_idx
  on public.kelec_vehicles(user_id, created_at desc);

create table if not exists public.kelec_vehicle_snapshots (
  id bigint generated always as identity primary key,
  vehicle_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  battery_percent numeric(5,2) check (battery_percent is null or battery_percent between 0 and 100),
  range_km numeric(8,2) check (range_km is null or range_km >= 0),
  charging boolean,
  odometer_km numeric(10,1) check (odometer_km is null or odometer_km >= 0),
  source text not null default 'renault',
  observed_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint kelec_snapshot_vehicle_owner_fk
    foreign key (vehicle_id, user_id) references public.kelec_vehicles(id, user_id) on delete cascade
);
create index if not exists kelec_snapshots_user_time_idx
  on public.kelec_vehicle_snapshots(user_id, observed_at desc);
create index if not exists kelec_snapshots_vehicle_time_idx
  on public.kelec_vehicle_snapshots(vehicle_id, observed_at desc);

-- Connection state only; no Renault password, OTP, or access token is stored here.
create table if not exists public.kelec_provider_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider = 'renault'),
  status text not null default 'pending' check (status in ('pending','connected','revoked','error')),
  consent_reference text,
  granted_scopes text[] not null default '{}',
  connected_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, provider)
);
create index if not exists kelec_connections_user_idx
  on public.kelec_provider_connections(user_id);

alter table public.kelec_vehicles enable row level security;
alter table public.kelec_vehicle_snapshots enable row level security;
alter table public.kelec_provider_connections enable row level security;

drop policy if exists "Kelec users read own vehicles" on public.kelec_vehicles;
create policy "Kelec users read own vehicles" on public.kelec_vehicles
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Kelec users add own vehicles" on public.kelec_vehicles;
create policy "Kelec users add own vehicles" on public.kelec_vehicles
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Kelec users update own vehicles" on public.kelec_vehicles;
create policy "Kelec users update own vehicles" on public.kelec_vehicles
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "Kelec users delete own vehicles" on public.kelec_vehicles;
create policy "Kelec users delete own vehicles" on public.kelec_vehicles
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Kelec users read own snapshots" on public.kelec_vehicle_snapshots;
create policy "Kelec users read own snapshots" on public.kelec_vehicle_snapshots
  for select to authenticated using ((select auth.uid()) = user_id);
-- Snapshot writes are intentionally server-only until the Renault provider is approved.
drop policy if exists "Kelec users read own provider connection" on public.kelec_provider_connections;
create policy "Kelec users read own provider connection" on public.kelec_provider_connections
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Kelec users disconnect own provider" on public.kelec_provider_connections;
create policy "Kelec users disconnect own provider" on public.kelec_provider_connections
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.kelec_vehicles to authenticated;
grant select on public.kelec_vehicle_snapshots to authenticated;
grant select, delete on public.kelec_provider_connections to authenticated;
grant usage, select on sequence public.kelec_vehicle_snapshots_id_seq to authenticated;

comment on table public.kelec_vehicles is 'Kelec TR vehicle garage; isolated from CARPULSE tables.';
comment on table public.kelec_vehicle_snapshots is 'Kelec TR telemetry history; writes reserved for trusted provider sync.';
comment on table public.kelec_provider_connections is 'Kelec TR consent/connection metadata only; never store My Renault credentials or tokens here.';
