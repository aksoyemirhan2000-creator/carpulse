# CARPULSE moderation setup

The moderation endpoint and UI are deployed, but publishing privileges are intentionally not granted to ordinary accounts.

## Grant the project owner or a trusted moderator access

In Supabase Dashboard:
1. Open **Authentication → Users**.
2. Select the intended moderator account.
3. Edit **App Metadata** (not User Metadata).
4. Set either `{"role":"admin"}` or `{"role":"moderator"}`.
5. Save and have the user sign out and back in so the refreshed JWT contains the new claim.

Do not put the role in user-editable metadata. A user must never be able to grant themselves moderator access.

## What moderators can do

- View pending problem reports and solution suggestions.
- Publish or reject an item.
- Add an optional moderation note (up to 1,000 characters).
- Every decision is written to `moderation_actions` with the moderator ID, target, action, reason and timestamp.

## Security

- The Edge Function requires a valid JWT and checks only server-controlled `app_metadata` roles.
- The service-role key stays inside Supabase Edge Function secrets.
- The moderation audit table has RLS enabled and no client-facing policies.
- Ordinary users can only submit pending content; they cannot publish it themselves.

## Manual review policy

Before publishing, check for personal data, plates/VINs, unsupported safety claims, harassment, spam and unsupported repair instructions. Preserve the distinction between owner experience, official recall, manufacturer bulletin and verified technical evidence.
