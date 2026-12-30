# CARPULSE private submissions — administrator access

Contact submissions and Plus waitlist entries are stored in the non-API-exposed `private` schema. The `anon` and `authenticated` roles have no schema usage or table read privileges. The public Edge Function can only invoke the narrow write RPCs; it cannot return stored submissions.

Run these queries in the Supabase SQL Editor using a project administrator session.

## Contact submissions

```sql
select id, full_name, email, topic, message, created_at
from private.contact_submissions
order by created_at desc
limit 200;
```

## Plus waitlist

```sql
select id, email, consent, consent_version, created_at
from private.plus_waitlist
order by created_at desc
limit 200;
```

## Access check

```sql
select
  has_schema_privilege('anon', 'private', 'USAGE') as anon_schema_access,
  has_schema_privilege('authenticated', 'private', 'USAGE') as member_schema_access,
  has_table_privilege('anon', 'private.contact_submissions', 'SELECT') as anon_contact_read,
  has_table_privilege('authenticated', 'private.contact_submissions', 'SELECT') as member_contact_read,
  has_table_privilege('anon', 'private.plus_waitlist', 'SELECT') as anon_waitlist_read,
  has_table_privilege('authenticated', 'private.plus_waitlist', 'SELECT') as member_waitlist_read;
```

All six values should be `false`. Do not create public read policies or expose these tables through client-side queries.

Retention periods have not yet been approved. Do not create automatic deletion schedules until the data controller and legal reviewer set the retention policy.
