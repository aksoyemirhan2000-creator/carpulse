-- CARPULSE community, garage and AI foundation (additive; no existing data is deleted)
create table if not exists public.user_vehicles (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 vehicle_variant_id uuid not null references public.vehicle_variants(id) on delete restrict,
 nickname text,
 current_mileage_km integer check (current_mileage_km is null or current_mileage_km between 0 and 2000000),
 purchased_at date,
 notes text check (notes is null or char_length(notes) <= 1000),
 is_primary boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists user_vehicles_user_created_idx on public.user_vehicles(user_id, created_at desc);
create unique index if not exists user_vehicles_one_primary_idx on public.user_vehicles(user_id) where is_primary;
alter table public.user_vehicles enable row level security;
drop policy if exists "Users read own garage" on public.user_vehicles;
create policy "Users read own garage" on public.user_vehicles for select to authenticated using (auth.uid()=user_id);
drop policy if exists "Users add own garage vehicles" on public.user_vehicles;
create policy "Users add own garage vehicles" on public.user_vehicles for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Users update own garage vehicles" on public.user_vehicles;
create policy "Users update own garage vehicles" on public.user_vehicles for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "Users delete own garage vehicles" on public.user_vehicles;
create policy "Users delete own garage vehicles" on public.user_vehicles for delete to authenticated using (auth.uid()=user_id);

create table if not exists public.report_reactions (
 id uuid primary key default gen_random_uuid(),
 report_id uuid not null references public.problem_reports(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 reaction text not null default 'helpful' check (reaction in ('helpful')),
 created_at timestamptz not null default now(),
 unique(report_id,user_id)
);
create index if not exists report_reactions_report_idx on public.report_reactions(report_id);
alter table public.report_reactions enable row level security;
drop policy if exists "Authenticated read report reactions" on public.report_reactions;
create policy "Authenticated read report reactions" on public.report_reactions for select to authenticated using (true);
drop policy if exists "Users add own report reactions" on public.report_reactions;
create policy "Users add own report reactions" on public.report_reactions for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Users remove own report reactions" on public.report_reactions;
create policy "Users remove own report reactions" on public.report_reactions for delete to authenticated using (auth.uid()=user_id);

create table if not exists public.user_follows (
 id uuid primary key default gen_random_uuid(),
 follower_id uuid not null references auth.users(id) on delete cascade,
 followed_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 check (follower_id <> followed_id),
 unique(follower_id,followed_id)
);
create index if not exists user_follows_followed_idx on public.user_follows(followed_id);
alter table public.user_follows enable row level security;
drop policy if exists "Users read follow graph" on public.user_follows;
create policy "Users read own follow edges" on public.user_follows for select to authenticated using (auth.uid()=follower_id or auth.uid()=followed_id);
drop policy if exists "Users follow as themselves" on public.user_follows;
create policy "Users follow as themselves" on public.user_follows for insert to authenticated with check (auth.uid()=follower_id);
drop policy if exists "Users unfollow as themselves" on public.user_follows;
create policy "Users unfollow as themselves" on public.user_follows for delete to authenticated using (auth.uid()=follower_id);

create table if not exists public.user_notifications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null,
 kind text not null check (kind in ('follow','reaction','comment','solution')),
 report_id uuid references public.problem_reports(id) on delete cascade,
 message text not null check (char_length(message) between 1 and 300),
 is_read boolean not null default false,
 created_at timestamptz not null default now()
);
create index if not exists user_notifications_user_created_idx on public.user_notifications(user_id,created_at desc);
alter table public.user_notifications enable row level security;
drop policy if exists "Users read own notifications" on public.user_notifications;
create policy "Users read own notifications" on public.user_notifications for select to authenticated using (auth.uid()=user_id);
drop policy if exists "Users update own notifications" on public.user_notifications;
create policy "Users update own notifications" on public.user_notifications for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);

create table if not exists public.ai_diagnoses (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 vehicle_variant_id uuid references public.vehicle_variants(id) on delete set null,
 symptoms text not null check (char_length(symptoms) between 10 and 5000),
 context jsonb not null default '{}'::jsonb,
 result jsonb,
 status text not null default 'requested' check (status in ('requested','completed','failed')),
 created_at timestamptz not null default now()
);
create index if not exists ai_diagnoses_user_created_idx on public.ai_diagnoses(user_id,created_at desc);
alter table public.ai_diagnoses enable row level security;
drop policy if exists "Users read own AI diagnoses" on public.ai_diagnoses;
create policy "Users read own AI diagnoses" on public.ai_diagnoses for select to authenticated using (auth.uid()=user_id);
drop policy if exists "Users create own AI diagnoses" on public.ai_diagnoses;
create policy "Users create own AI diagnoses" on public.ai_diagnoses for insert to authenticated with check (auth.uid()=user_id);

grant select,insert,update,delete on public.user_vehicles to authenticated;
grant select,insert,delete on public.report_reactions to authenticated;
grant select,insert,delete on public.user_follows to authenticated;
grant select,update on public.user_notifications to authenticated;
grant select,insert on public.ai_diagnoses to authenticated;
