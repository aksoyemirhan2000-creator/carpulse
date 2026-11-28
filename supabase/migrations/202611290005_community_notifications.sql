-- Notification events are generated server-side by trusted database triggers.
create or replace function public.carpulse_notify_follow() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 insert into public.user_notifications(user_id,actor_id,kind,message)
 values(new.followed_id,new.follower_id,'follow','Yeni bir kullanıcı seni takip etmeye başladı.');
 return new;
end; $$;
drop trigger if exists carpulse_follow_notification on public.user_follows;
create trigger carpulse_follow_notification after insert on public.user_follows
for each row execute function public.carpulse_notify_follow();

create or replace function public.carpulse_notify_reaction() returns trigger
language plpgsql security definer set search_path=public as $$
declare owner_id uuid;
begin
 select user_id into owner_id from public.problem_reports where id=new.report_id;
 if owner_id is not null and owner_id <> new.user_id then
  insert into public.user_notifications(user_id,actor_id,kind,report_id,message)
  values(owner_id,new.user_id,'reaction',new.report_id,'Sorun bildirimin faydalı bulundu.');
 end if;
 return new;
end; $$;
drop trigger if exists carpulse_reaction_notification on public.report_reactions;
create trigger carpulse_reaction_notification after insert on public.report_reactions
for each row execute function public.carpulse_notify_reaction();

create or replace function public.carpulse_notify_comment() returns trigger
language plpgsql security definer set search_path=public as $$
declare owner_id uuid;
begin
 select user_id into owner_id from public.problem_reports where id=new.report_id;
 if owner_id is not null and owner_id <> new.user_id then
  insert into public.user_notifications(user_id,actor_id,kind,report_id,message)
  values(owner_id,new.user_id,'comment',new.report_id,'Sorun bildirine yeni yorum yapıldı.');
 end if;
 return new;
end; $$;
drop trigger if exists carpulse_comment_notification on public.report_comments;
create trigger carpulse_comment_notification after insert on public.report_comments
for each row execute function public.carpulse_notify_comment();

create or replace function public.carpulse_notify_solution() returns trigger
language plpgsql security definer set search_path=public as $$
declare owner_id uuid;
begin
 select user_id into owner_id from public.problem_reports where id=new.report_id;
 if owner_id is not null and owner_id <> new.user_id then
  insert into public.user_notifications(user_id,actor_id,kind,report_id,message)
  values(owner_id,new.user_id,'solution',new.report_id,'Sorun bildirine yeni çözüm önerisi geldi.');
 end if;
 return new;
end; $$;
drop trigger if exists carpulse_solution_notification on public.solutions;
create trigger carpulse_solution_notification after insert on public.solutions
for each row execute function public.carpulse_notify_solution();


-- Trigger functions are not callable directly by application roles.
revoke all on function public.carpulse_notify_follow() from public, anon, authenticated;
revoke all on function public.carpulse_notify_reaction() from public, anon, authenticated;
revoke all on function public.carpulse_notify_comment() from public, anon, authenticated;
revoke all on function public.carpulse_notify_solution() from public, anon, authenticated;
