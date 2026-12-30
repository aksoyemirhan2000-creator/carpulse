import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigin = (origin: string) =>
  origin === (Deno.env.get("APP_ORIGIN") ?? "https://carpulse-mu.vercel.app")
  || /^https:\/\/carpulse-git-[a-z0-9-]+\.vercel\.app$/i.test(origin);
const corsFor = (origin: string) => ({
  "Access-Control-Allow-Origin": allowedOrigin(origin) ? origin : (Deno.env.get("APP_ORIGIN") ?? "https://carpulse-mu.vercel.app"),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Vary": "Origin",
});

Deno.serve(async (req) => {
  const cors = corsFor(req.headers.get("Origin") ?? "");
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json({ available: false, reason: "login_required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? (() => {
    try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? null; }
    catch { return null; }
  })();
  const providerReady = Boolean(Deno.env.get("OPENAI_API_KEY"));
  const limit = Number(Deno.env.get("AI_DAILY_LIMIT") ?? 0);
  if (!url || !anon || !service || !providerReady || !Number.isInteger(limit) || limit < 1) {
    return json({ available: false, message: "Şu an kullanılamıyor." });
  }

  const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return json({ available: false, reason: "login_required" }, 401);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const start = new Date(); start.setUTCHours(0, 0, 0, 0);
  const { count, error } = await admin.from("ai_diagnoses").select("id", { count: "exact", head: true })
    .eq("user_id", user.id).gte("created_at", start.toISOString());
  if (error) return json({ available: false, message: "Şu an kullanılamıyor." }, 503);
  const remaining = Math.max(0, limit - (count ?? 0));
  return json({ available: remaining > 0, remaining, limit, resets_at: new Date(start.getTime() + 86400000).toISOString(),
    message: remaining > 0 ? null : "Bugünkü AI ön analiz hakkın doldu." });
});
