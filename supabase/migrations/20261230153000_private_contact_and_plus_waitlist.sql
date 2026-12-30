-- Private, service-role-only storage for contact requests and Plus waitlist.
create schema if not exists private authorization postgres;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.contact_submissions (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  topic text not null check (topic in ('correction','source_removal','security','personal_data')),
  message text not null,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists contact_submissions_rate_idx
  on private.contact_submissions (ip_hash, created_at desc);

create table if not exists private.plus_waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  consent boolean not null check (consent = true),
  consent_version text not null,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists plus_waitlist_rate_idx
  on private.plus_waitlist (ip_hash, created_at desc);

revoke all on private.contact_submissions, private.plus_waitlist from public, anon, authenticated;
grant select, insert on private.contact_submissions, private.plus_waitlist to service_role;

create or replace function public.submit_contact_request(
  p_full_name text, p_email text, p_topic text, p_message text, p_ip_hash text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from private.contact_submissions
      where ip_hash = p_ip_hash and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'rate_limit';
  end if;
  insert into private.contact_submissions(full_name,email,topic,message,ip_hash)
  values (left(trim(p_full_name),100),lower(trim(p_email)),p_topic,left(trim(p_message),5000),p_ip_hash);
end;
$$;
revoke all on function public.submit_contact_request(text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.submit_contact_request(text,text,text,text,text) to service_role;

create or replace function public.register_plus_waitlist(
  p_email text, p_consent boolean, p_consent_version text, p_ip_hash text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_consent is distinct from true then
    raise exception 'consent_required';
  end if;
  if (select count(*) from private.plus_waitlist
      where ip_hash = p_ip_hash and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'rate_limit';
  end if;
  insert into private.plus_waitlist(email,consent,consent_version,ip_hash)
  values (lower(trim(p_email)),true,left(p_consent_version,40),p_ip_hash)
  on conflict (email) do update
    set consent = true, consent_version = excluded.consent_version, ip_hash = excluded.ip_hash;
end;
$$;
revoke all on function public.register_plus_waitlist(text,boolean,text,text) from public, anon, authenticated;
grant execute on function public.register_plus_waitlist(text,boolean,text,text) to service_role;
