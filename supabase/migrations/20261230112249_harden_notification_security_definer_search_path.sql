-- Notification trigger functions use fully qualified public table names.
-- Remove mutable schema resolution from SECURITY DEFINER execution contexts.
ALTER FUNCTION public.carpulse_notify_comment() SET search_path = '';
ALTER FUNCTION public.carpulse_notify_follow() SET search_path = '';
ALTER FUNCTION public.carpulse_notify_reaction() SET search_path = '';
ALTER FUNCTION public.carpulse_notify_solution() SET search_path = '';
