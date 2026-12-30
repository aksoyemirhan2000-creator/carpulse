import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigin = (origin: string) =>
  origin === (Deno.env.get("APP_ORIGIN") ?? "https://carpulse-mu.vercel.app")
  || /^https:\/\/carpulse-git-[a-z0-9-]+\.vercel\.app$/i.test(origin);
const corsFor = (origin: string) => ({
  "Access-Control-Allow-Origin": allowedOrigin(origin) ? origin : (Deno.env.get("APP_ORIGIN") ?? "https://carpulse-mu.vercel.app"),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

Deno.serve(async (req) => {
  const cors = corsFor(req.headers.get("Origin") ?? "");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const openaiKey = Deno.env.get("OPENAI_API_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    ?? (() => {
      try {
        const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
        return keys.default ?? null;
      } catch {
        return null;
      }
    })();
  if (!supabaseUrl || !anonKey || !openaiKey || !serviceRoleKey) {
    return json({ error: "Server configuration is incomplete" }, 503);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return json({ error: "Invalid session" }, 401);

  let body: { symptoms?: string; vehicle_variant_id?: string | null; mileage_km?: number | null; conditions?: string } = {};
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const symptoms = String(body.symptoms ?? "").trim();
  if (symptoms.length < 10 || symptoms.length > 5000) return json({ error: "Symptoms must be 10–5000 characters" }, 400);
  const mileage = body.mileage_km == null ? null : Number(body.mileage_km);
  if (mileage !== null && (!Number.isInteger(mileage) || mileage < 0 || mileage > 2000000)) return json({ error: "Mileage must be an integer between 0 and 2000000" }, 400);
  const conditions = String(body.conditions ?? "").trim().slice(0, 1000);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // The daily limit is deliberately configuration-driven; no quota is invented in code.
  const dailyLimit = Number(Deno.env.get("AI_DAILY_LIMIT") ?? 0);
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1) {
    return json({ error: "AI analysis is currently unavailable." }, 503);
  }
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const { count: usedToday, error: quotaError } = await admin.from("ai_diagnoses")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", dayStart.toISOString());
  if (quotaError) return json({ error: "AI analysis is currently unavailable." }, 503);
  if ((usedToday ?? 0) >= dailyLimit) {
    return json({ error: "Today's AI analysis limit has been reached." }, 429);
  }

  const { data: record, error: insertError } = await supabase.from("ai_diagnoses").insert({
    user_id: user.id,
    vehicle_variant_id: body.vehicle_variant_id || null,
    symptoms,
    context: { mileage_km: mileage, conditions },
    status: "requested",
  }).select("id").single();
  if (insertError) return json({ error: "Could not save diagnosis request" }, 400);

  try {
    const prompt = [
      "You are CARPULSE, an automotive troubleshooting assistant. This is preliminary guidance, not a confirmed diagnosis.",
      "Never claim certainty from symptoms alone. Rank plausible causes, explain why, suggest safe checks, and identify red flags requiring the vehicle to stop and be inspected.",
      "Do not instruct users to disable safety systems, work under an unsupported vehicle, or perform dangerous repairs. For brakes, steering, fuel leaks, overheating, smoke, or high-voltage EV systems, recommend professional inspection.",
      "Return concise Turkish JSON with keys: summary, possible_causes (array of {cause, likelihood, reasoning}), safe_checks (array), urgency (low|medium|high|stop), professional_help_when (array), disclaimer.",
      "Vehicle variant id: " + String(body.vehicle_variant_id ?? "not provided"),
      "Mileage km: " + String(mileage ?? "not provided"),
      "Conditions: " + String(conditions || "not provided"),
      "Symptoms: " + symptoms,
    ].join("\n\n");
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": "Bearer " + openaiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_MODEL") ?? "gpt-4.1-mini",
        input: prompt,
        text: { format: { type: "json_object" } },
        max_output_tokens: 1200,
      }),
    });
    if (!response.ok) {
      const providerError = await response.json().catch(() => ({}));
      const providerCode = providerError?.error?.code ?? providerError?.error?.type;
      if (response.status === 429 && providerCode === "insufficient_quota") {
        throw new Error("AI_BILLING_REQUIRED");
      }
      console.error("OpenAI provider request failed", response.status, providerCode ?? "unknown");
      throw new Error("AI provider request failed");
    }
    const result = await response.json();
    const output = (result.output ?? []).flatMap((item: any) => item.content ?? [])
      .filter((item: any) => item.type === "output_text").map((item: any) => item.text).join("");
    const parsed = JSON.parse(output);
    const { error: updateError } = await admin.from("ai_diagnoses")
      .update({ result: parsed, status: "completed" }).eq("id", record.id).eq("user_id", user.id);
    if (updateError) throw new Error("Could not save diagnosis result");
    return json({ id: record.id, result: parsed });
  } catch (error) {
    await admin.from("ai_diagnoses").update({ status: "failed" }).eq("id", record.id).eq("user_id", user.id);
    return json({ error: "AI analysis failed. Please try again later.", id: record.id }, 502);
  }
});
