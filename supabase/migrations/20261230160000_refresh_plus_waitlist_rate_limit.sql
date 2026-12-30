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
    set consent = true, consent_version = excluded.consent_version, ip_hash = excluded.ip_hash, created_at = now();
end;
$$;
revoke all on function public.register_plus_waitlist(text,boolean,text,text) from public, anon, authenticated;
grant execute on function public.register_plus_waitlist(text,boolean,text,text) to service_role;