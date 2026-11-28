# CARPULSE garage, community and AI rollout

The frontend and additive database/function code are committed to `main`. The database migrations and Edge Function are **not deployed automatically by the Vercel static-site deployment**.

## 1. Apply database migrations

In Supabase Dashboard → SQL Editor, open `supabase/SQL_EDITOR_SETUP.sql` from GitHub, copy its complete contents into a new SQL query, and click **Run** once. The self-contained bundle creates the comments table first, then adds the garage, reactions, follows, notifications, AI history and notification triggers. It is additive and safe to re-run; it does not delete existing user data.

They add the user's private garage, helpful reactions, follows, notifications and AI diagnosis history. They do not delete or rewrite existing records. RLS is enabled and user-owned records are scoped to `auth.uid()`.

## 2. Deploy the AI Edge Function

Deployment still requires an authorized project owner. It can be done with Supabase CLI from the repository root:

```sh
supabase functions deploy diagnose
supabase secrets set OPENAI_API_KEY=YOUR_SERVER_SIDE_KEY
supabase secrets set OPENAI_MODEL=gpt-4.1-mini
supabase secrets set APP_ORIGIN=https://carpulse-mu.vercel.app
```

The function uses the Supabase project URL and anon key injected by the Edge Runtime. Never put the OpenAI key in `index.html`, GitHub, or a browser variable. The function verifies the user's Supabase session and saves each request/result to `ai_diagnoses`.

## 3. Verify after deployment

- Sign in with a test account.
- Select a vehicle from the catalog and add it to Garajım.
- Remove the test vehicle and verify it disappears only from that account.
- Submit a test issue, add a comment and solution.
- Use a second test account to follow the first account and mark a report helpful.
- Verify notification events appear for the report owner.
- Deploy the Edge Function and test a non-urgent, low-risk symptom. Confirm the result is labelled preliminary, and confirm invalid/unauthenticated calls are rejected.
- Check Supabase Logs and Vercel deployment status.

## Important boundaries

AI output is a preliminary troubleshooting aid, not a diagnosis or repair instruction. Brake, steering, fuel, overheating, smoke and EV high-voltage issues should be inspected by a qualified professional. The feature must not be used to decide that a safety-critical vehicle is safe to drive.

The public frontend cannot perform these database migrations or deploy Supabase Edge Functions. A project owner must run the SQL and CLI deployment steps above.
