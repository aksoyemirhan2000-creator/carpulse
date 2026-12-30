-- Add covering indexes for foreign-key columns reported by Supabase advisors.
-- These indexes improve join and parent-row maintenance performance without
-- changing row visibility, ownership rules, or application behavior.

create index if not exists external_forum_records_brand_id_idx
  on public.external_forum_records (brand_id);

create index if not exists external_forum_records_engine_id_idx
  on public.external_forum_records (engine_id);

create index if not exists kelec_vehicle_snapshots_vehicle_user_idx
  on public.kelec_vehicle_snapshots (vehicle_id, user_id);

create index if not exists maintenance_reminders_user_vehicle_id_idx
  on public.maintenance_reminders (user_vehicle_id);

create index if not exists moderation_actions_moderator_id_idx
  on public.moderation_actions (moderator_id);
