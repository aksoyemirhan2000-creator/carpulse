-- CARPULSE RLS policy performance and duplicate-policy cleanup.
-- Keeps the same ownership rules and public catalog read access.
alter policy "Users can add their own report comments" on public.report_comments
  with check ((select auth.uid()) = user_id);
alter policy "Users can delete their own report comments" on public.report_comments
  using ((select auth.uid()) = user_id);

alter policy "Users read own garage" on public.user_vehicles
  using ((select auth.uid()) = user_id);
alter policy "Users add own garage vehicles" on public.user_vehicles
  with check ((select auth.uid()) = user_id);
alter policy "Users update own garage vehicles" on public.user_vehicles
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
alter policy "Users delete own garage vehicles" on public.user_vehicles
  using ((select auth.uid()) = user_id);

alter policy "Users add own report reactions" on public.report_reactions
  with check ((select auth.uid()) = user_id);
alter policy "Users remove own report reactions" on public.report_reactions
  using ((select auth.uid()) = user_id);

alter policy "Users read own follow edges" on public.user_follows
  using ((select auth.uid()) = follower_id or (select auth.uid()) = followed_id);
alter policy "Users follow as themselves" on public.user_follows
  with check ((select auth.uid()) = follower_id);
alter policy "Users unfollow as themselves" on public.user_follows
  using ((select auth.uid()) = follower_id);

alter policy "Users read own notifications" on public.user_notifications
  using ((select auth.uid()) = user_id);
alter policy "Users update own notifications" on public.user_notifications
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter policy "Users read own AI diagnoses" on public.ai_diagnoses
  using ((select auth.uid()) = user_id);
alter policy "Users create own AI diagnoses" on public.ai_diagnoses
  with check ((select auth.uid()) = user_id);

-- These legacy policies duplicate the newer named catalog policies exactly.
drop policy if exists "Public can read brands" on public.brands;
drop policy if exists "Public can read models" on public.vehicle_models;
drop policy if exists "Public can read variants" on public.vehicle_variants;
