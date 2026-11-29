-- Account privacy and maintenance reminders. Additive; no existing records are rewritten.
alter table public.problem_reports alter column user_id drop not null;
alter table public.problem_reports add column if not exists author_label text not null default 'CARPULSE sürücüsü';

create table if not exists public.maintenance_reminders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 user_vehicle_id uuid references public.user_vehicles(id) on delete cascade,
 kind text not null check(kind in ('oil','inspection','insurance','casco','other')),
 title text not null check(char_length(title) between 1 and 120),
 due_date date,
 due_mileage_km integer check(due_mileage_km is null or due_mileage_km between 0 and 2000000),
 completed_at timestamptz,
 created_at timestamptz not null default now(),
 check(due_date is not null or due_mileage_km is not null)
);
create index if not exists maintenance_reminders_user_due_idx on public.maintenance_reminders(user_id,due_date,due_mileage_km);
alter table public.maintenance_reminders enable row level security;
drop policy if exists "Users manage own maintenance reminders" on public.maintenance_reminders;
create policy "Users manage own maintenance reminders" on public.maintenance_reminders
 for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
grant select,insert,update,delete on public.maintenance_reminders to authenticated;

-- The account deletion endpoint uses the service role after verifying the user's own JWT.
-- Published records may be retained only after detaching the author identity.
