alter table public.external_forum_records drop constraint if exists external_forum_match_integrity;
alter table public.external_forum_records add constraint external_forum_match_integrity check (
 (match_confidence='none' and brand_id is null and model_id is null and engine_id is null)
 or (match_confidence in ('high','medium','low') and brand_id is not null and model_id is not null)
);
create or replace function public.external_forum_validate_catalog_match()
returns trigger language plpgsql as $$
declare model_brand uuid; variant_model uuid;
begin
 if new.model_id is not null then
  select brand_id into model_brand from public.vehicle_models where id=new.model_id;
  if model_brand is null or model_brand<>new.brand_id then
   raise exception 'External forum brand_id does not match model_id';
  end if;
 end if;
 if new.engine_id is not null then
  select model_id into variant_model from public.vehicle_variants where id=new.engine_id;
  if variant_model is null or variant_model<>new.model_id then
   raise exception 'External forum engine_id does not belong to model_id';
  end if;
 end if;
 return new;
end; $$;
drop trigger if exists external_forum_validate_catalog_match on public.external_forum_records;
create trigger external_forum_validate_catalog_match before insert or update of brand_id,model_id,engine_id
on public.external_forum_records for each row execute function public.external_forum_validate_catalog_match();