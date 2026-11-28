# CARPULSE garage, community and AI rollout

The frontend and additive database/function code are committed to `main`. Vercel deploys the frontend automatically; Supabase database and Edge Function changes are deployed separately.

## 1. Apply database migrations

In Supabase Dashboard → SQL Editor, open `supabase/SQL_EDITOR_SETUP.sql` from GitHub, copy its complete contents into a new SQL query, and click **Run** once. The self-contained bundle creates the comments table first, then adds the garage, reactions, follows, notifications, AI history and notification triggers. It is additive and safe to re-run; it does not delete existing user data.

They add the user's private garage, helpful reactions, follows, notifications and AI diagnosis history. They do not delete or rewrite existing records. RLS is enabled and user-owned records are scoped to `auth.uid()`.

## 2. AI Edge Function deployment

The `diagnose` function is deployed to the connected production project. It validates the user's Supabase session, inserts the request with the user-scoped client, and writes the result with a server-only Supabase service key. Never put the OpenAI key or Supabase service key in `index.html`, GitHub, or a browser variable.

Required Edge Function secret: `OPENAI_API_KEY`. The default model is `gpt-4.1-mini`; optional `OPENAI_MODEL` and `APP_ORIGIN` secrets may override the defaults. OpenAI API usage requires API billing/credits separate from ChatGPT subscriptions.

## 3. Verify after deployment

- Sign in with a test account.
- Select a vehicle from the catalog and add it to Garajım.
- Remove the test vehicle and verify it disappears only from that account.
- Submit a test issue, add a comment and solution.
- Use a second test account to follow the first account and mark a report helpful.
- Verify notification events appear for the report owner.
- Test the deployed Edge Function with a signed-in account and a non-urgent, low-risk symptom. Confirm the result is labelled preliminary, and confirm invalid/unauthenticated calls are rejected. An OpenAI API balance/credit is required for a successful model response.
- Check Supabase Logs and Vercel deployment status.

## Important boundaries

AI output is a preliminary troubleshooting aid, not a diagnosis or repair instruction. Brake, steering, fuel, overheating, smoke and EV high-voltage issues should be inspected by a qualified professional. The feature must not be used to decide that a safety-critical vehicle is safe to drive.

The public frontend cannot perform these database migrations or deploy Supabase Edge Functions. A project owner must run the SQL and CLI deployment steps above.
