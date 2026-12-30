-- Use an initplan for auth.uid() in the row-level security predicate.
DROP POLICY IF EXISTS "Users manage own maintenance reminders" ON public.maintenance_reminders;
CREATE POLICY "Users manage own maintenance reminders"
ON public.maintenance_reminders
FOR ALL
TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);

-- Both indexes had the same btree expression and column ordering.
-- Keep the descriptive make/model/year index and remove the duplicate.
DROP INDEX IF EXISTS public.vehicle_issue_evidence_vehicle_idx;
