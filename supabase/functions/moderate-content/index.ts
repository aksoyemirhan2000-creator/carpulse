import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "https://carpulse-mu.vercel.app",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

Deno.serve(async (req) => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...cors, "Content-Type": "application/json" },
  });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!["GET", "POST"].includes(req.method)) return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    ?? (() => {
      try {
        const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
        return keys.default ?? null;
      } catch { return null; }
    })();
  if (!url || !anonKey || !serviceKey) return json({ error: "Server configuration is incomplete" }, 503);

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return json({ error: "Invalid session" }, 401);

  const appMeta = user.app_metadata ?? {};
  const roles = Array.isArray(appMeta.roles) ? appMeta.roles : [];
  if (appMeta.role !== "admin" && appMeta.role !== "moderator" && !roles.includes("admin") && !roles.includes("moderator")) {
    return json({ error: "Moderator permission required" }, 403);
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (req.method === "GET") {
    const [reports, solutions] = await Promise.all([
      admin.from("problem_reports")
        .select("id,title,description,category,mileage_km,severity,created_at,vehicle_variants(engine_name,vehicle_models(name,brands(name)))")
        .eq("status", "pending").order("created_at", { ascending: true }).limit(100),
      admin.from("solutions")
        .select("id,description,repair_cost,currency,created_at,problem_reports(title)")
        .eq("status", "pending").order("created_at", { ascending: true }).limit(100),
    ]);
    if (reports.error || solutions.error) return json({ error: "Moderation queue could not be loaded" }, 500);
    return json({ reports: reports.data ?? [], solutions: solutions.data ?? [] });
  }

  let body: { target_type?: string; target_id?: string; action?: string; reason?: string } = {};
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const targetType = body.target_type;
  const targetId = String(body.target_id ?? "");
  const action = body.action;
  const reason = String(body.reason ?? "").trim().slice(0, 1000);
  if (!["problem_report", "solution"].includes(targetType ?? "") || !/^[0-9a-f-]{36}$/i.test(targetId) || !["publish", "reject"].includes(action ?? "")) {
    return json({ error: "Invalid moderation request" }, 400);
  }

  const table = targetType === "problem_report" ? "problem_reports" : "solutions";
  const { data: changed, error: updateError } = await admin.from(table)
    .update({ status: action === "publish" ? "published" : "rejected" })
    .eq("id", targetId).eq("status", "pending").select("id").maybeSingle();
  if (updateError) return json({ error: "Could not update content status" }, 500);
  if (!changed) return json({ error: "Content is not pending or does not exist" }, 409);

  const { error: auditError } = await admin.from("moderation_actions").insert({
    moderator_id: user.id, target_type: targetType, target_id: targetId, action, reason,
  });
  if (auditError) {
    console.error("Moderation audit insert failed", auditError.message);
    return json({ error: "Content status changed, but the audit record could not be saved. Contact the project owner." }, 500);
  }
  return json({ ok: true, target_id: targetId, status: action === "publish" ? "published" : "rejected" });
});
