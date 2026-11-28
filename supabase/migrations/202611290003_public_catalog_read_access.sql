-- CARPULSE public vehicle catalog read access.
-- Catalog rows are reference data; clients may read but never write them.
-- Existing rows and data are untouched.

grant select on table public.brands to anon, authenticated;
grant select on table public.vehicle_models to anon, authenticated;
grant select on table public.vehicle_variants to anon, authenticated;

alter table public.brands enable row level security;
alter table public.vehicle_models enable row level security;
alter table public.vehicle_variants enable row level security;

drop policy if exists "Public can read vehicle brands" on public.brands;
create policy "Public can read vehicle brands"
  on public.brands for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read vehicle models" on public.vehicle_models;
create policy "Public can read vehicle models"
  on public.vehicle_models for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read vehicle variants" on public.vehicle_variants;
create policy "Public can read vehicle variants"
  on public.vehicle_variants for select
  to anon, authenticated
  using (true);
