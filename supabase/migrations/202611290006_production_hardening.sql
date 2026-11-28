-- CARPULSE production hardening and foreign-key indexes.
-- Additive only; preserves all existing records.
create index if not exists ai_diagnoses_vehicle_variant_idx on public.ai_diagnoses(vehicle_variant_id);
create index if not exists report_comments_user_idx on public.report_comments(user_id);
create index if not exists report_reactions_user_idx on public.report_reactions(user_id);
create index if not exists solutions_user_idx on public.solutions(user_id);
create index if not exists user_notifications_actor_idx on public.user_notifications(actor_id);
create index if not exists user_notifications_report_idx on public.user_notifications(report_id);
create index if not exists user_vehicles_vehicle_variant_idx on public.user_vehicles(vehicle_variant_id);

-- The auth trigger invokes this function; client RPC execution is not required.
revoke all on function public.handle_new_user() from public, anon, authenticated;
