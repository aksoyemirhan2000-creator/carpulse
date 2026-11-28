-- CARPULSE catalog merge. Safe to re-run; existing catalog rows are retained.
-- Source rows are matched case-insensitively by make/model/engine/generation/year.
begin;

insert into public.vehicle_catalog_sources
  (source_name, source_url, license_name, license_url, attribution_text, market_scope)
select
  'vehicle-makes-models v1.0.3',
  'https://github.com/gor3a/vehicle-makes-models',
  'Open Database License (ODbL) v1.0',
  'https://opendatacommons.org/licenses/odbl/1-0/',
  'Data attribution: vehicle-makes-models project; upstream make/model/generation/engine data from autoevolution.com. Adapted for CARPULSE.',
  'Global dataset; market coverage varies by make'
where not exists (
  select 1 from public.vehicle_catalog_sources
  where source_name = 'vehicle-makes-models v1.0.3'
);

-- Brands
insert into public.brands(name)
select distinct trim(s.make)
from public.vehicle_catalog_import_staging s
where nullif(trim(s.make),'') is not null
  and not exists (
    select 1 from public.brands b
    where lower(trim(b.name)) = lower(trim(s.make))
  );

-- Models
insert into public.vehicle_models(brand_id, name)
select distinct b.id, trim(s.model)
from public.vehicle_catalog_import_staging s
join public.brands b on lower(trim(b.name)) = lower(trim(s.make))
where nullif(trim(s.model),'') is not null
  and not exists (
    select 1 from public.vehicle_models m
    where m.brand_id = b.id
      and lower(trim(m.name)) = lower(trim(s.model))
  );

-- Engine / generation variants
with src as (
  select distinct
    b.id as brand_id,
    m.id as model_id,
    nullif(trim(s.generation),'') as generation_name,
    coalesce(nullif(trim(s.engine_label),''), nullif(trim(s.generation),''), 'Unknown engine') as engine_name,
    nullif(trim(s.fuel_type),'') as fuel_type,
    nullif(trim(s.transmission),'') as transmission,
    nullif(trim(s.body_type),'') as body_type,
    nullif(trim(s.drivetrain),'') as drivetrain,
    nullif(trim(s.gen_year_start),'') as year_start_txt,
    nullif(trim(s.gen_year_end),'') as year_end_txt,
    nullif(trim(s.cylinders),'') as cylinders_txt,
    nullif(trim(s.displacement_cc),'') as displacement_txt,
    nullif(trim(s.power_hp),'') as power_txt,
    nullif(trim(s.torque_nm),'') as torque_txt,
    nullif(trim(s.zero_to_100_s),'') as zero_txt,
    nullif(trim(s.top_speed_kmh),'') as speed_txt,
    nullif(trim(s.fuel_economy_combined_l100),'') as economy_txt,
    s.make, s.model
  from public.vehicle_catalog_import_staging s
  join public.brands b on lower(trim(b.name)) = lower(trim(s.make))
  join public.vehicle_models m on m.brand_id=b.id and lower(trim(m.name))=lower(trim(s.model))
  where nullif(trim(s.make),'') is not null and nullif(trim(s.model),'') is not null
)
insert into public.vehicle_variants
  (model_id, engine_name, fuel_type, transmission, year_from, year_to,
   generation_name, body_type, drivetrain, cylinders, displacement_cc,
   power_hp, torque_nm, zero_to_100_s, top_speed_kmh,
   fuel_economy_combined_l100, source_id, source_record_key, verification_status)
select
  src.model_id, src.engine_name, src.fuel_type, src.transmission,
  case when src.year_start_txt ~ '^[0-9]{4}$' then src.year_start_txt::integer end,
  case when src.year_end_txt ~ '^[0-9]{4}$' then src.year_end_txt::integer end,
  src.generation_name, src.body_type, src.drivetrain,
  case when src.cylinders_txt ~ '^[0-9]+$' then src.cylinders_txt::integer end,
  case when src.displacement_txt ~ '^[0-9]+$' then src.displacement_txt::integer end,
  case when src.power_txt ~ '^-?[0-9]+([.][0-9]+)?$' then src.power_txt::numeric end,
  case when src.torque_txt ~ '^-?[0-9]+([.][0-9]+)?$' then src.torque_txt::numeric end,
  case when src.zero_txt ~ '^-?[0-9]+([.][0-9]+)?$' then src.zero_txt::numeric end,
  case when src.speed_txt ~ '^[0-9]+$' then src.speed_txt::integer end,
  case when src.economy_txt ~ '^-?[0-9]+([.][0-9]+)?$' then src.economy_txt::numeric end,
  (select id from public.vehicle_catalog_sources where source_name='vehicle-makes-models v1.0.3' order by created_at desc limit 1),
  concat_ws('|', lower(src.make), lower(src.model), lower(coalesce(src.generation_name,'')), lower(src.engine_name), coalesce(src.year_start_txt,'')),
  'source_listed'
from src
where not exists (
  select 1 from public.vehicle_variants v
  where v.model_id=src.model_id
    and lower(trim(v.engine_name))=lower(trim(src.engine_name))
    and coalesce(lower(trim(v.generation_name)),'')=coalesce(lower(trim(src.generation_name)),'')
    and coalesce(v.year_from,-1)=coalesce(case when src.year_start_txt ~ '^[0-9]{4}$' then src.year_start_txt::integer end,-1)
);

commit;

-- Verify after merge:
-- select (select count(*) from public.brands) brands,
--        (select count(*) from public.vehicle_models) models,
--        (select count(*) from public.vehicle_variants) variants,
--        (select count(*) from public.vehicle_catalog_import_staging) staged_rows;
