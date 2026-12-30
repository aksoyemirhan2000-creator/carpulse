-- RLS does not govern TRUNCATE, REFERENCES, or TRIGGER privileges.
-- The moderation audit table is not directly exposed to client roles.
REVOKE TRUNCATE, REFERENCES, TRIGGER
ON TABLE public.moderation_actions
FROM PUBLIC, anon, authenticated, service_role;
