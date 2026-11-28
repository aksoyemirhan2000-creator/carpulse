-- CARPULSE bulk vehicle catalog import staging
-- Import engines.csv from vehicle-data-csv.zip into this staging table.
-- All incoming values are text intentionally; conversion happens in the merge query.

create table if not exists public.vehicle_catalog_import_staging (
  make_group text,
  make text,
  model text,
  generation text,
  gen_year_start text,
  gen_year_end text,
  body_type text,
  engine_label text,
  fuel_type text,
  cylinders text,
  displacement_cc text,
  power_hp text,
  torque_nm text,
  transmission text,
  drivetrain text,
  zero_to_100_s text,
  top_speed_kmh text,
  fuel_economy_combined_l100 text,
  length_mm text,
  width_mm text,
  height_mm text,
  wheelbase_mm text,
  curb_weight_kg text
);

create index if not exists vehicle_catalog_import_staging_make_model_idx
  on public.vehicle_catalog_import_staging(make, model);

alter table public.vehicle_catalog_import_staging enable row level security;
-- No anon/authenticated read or write policies: only dashboard import / privileged SQL.
