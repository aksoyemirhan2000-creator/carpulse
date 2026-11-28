-- CARPULSE community comments
-- Run this migration once in Supabase SQL Editor.
create table if not exists public.report_comments (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.problem_reports(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists report_comments_report_created_idx
  on public.report_comments(report_id, created_at);

alter table public.report_comments enable row level security;

drop policy if exists "Authenticated users can read report comments" on public.report_comments;
create policy "Authenticated users can read report comments"
  on public.report_comments for select
  to authenticated using (true);

drop policy if exists "Users can add their own report comments" on public.report_comments;
create policy "Users can add their own report comments"
  on public.report_comments for insert
  to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own report comments" on public.report_comments;
create policy "Users can delete their own report comments"
  on public.report_comments for delete
  to authenticated using (auth.uid() = user_id);
