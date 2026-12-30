-- Keep trigger functions from resolving objects through a mutable search_path.
-- All application objects referenced by these functions are schema-qualified.
ALTER FUNCTION public.external_forum_touch_updated_at() SET search_path = '';
ALTER FUNCTION public.external_forum_validate_catalog_match() SET search_path = '';
