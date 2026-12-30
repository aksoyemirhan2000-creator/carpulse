import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const productionOrigin = "https://carpulse-mu.vercel.app";
const allowedOrigin = (origin: string) =>
  origin === (Deno.env.get("APP_ORIGIN") ?? productionOrigin)
  || /^https:\/\/carpulse-git-[a-z0-9-]+\.vercel\.app$/i.test(origin);
const corsFor = (origin: string) => ({
  "Access-Control-Allow-Origin": allowedOrigin(origin) ? origin : productionOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

Deno.serve(async (req) => {
  const cors = corsFor(req.headers.get("Origin") ?? "");
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const origin = req.headers.get("Origin") ?? "";
  if (!allowedOrigin(origin)) return json({ error: "Origin not allowed" }, 403);
  const publicKey = req.headers.get("apikey") ?? "";
  if (!publicKey.startsWith("sb_publishable_") && !publicKey.startsWith("eyJ")) {
    return json({ error: "Public project key required" }, 401);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? (() => {
    try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? null; }
    catch { return null; }
  })();
  if (!url || !serviceKey) return json({ error: "Başvuru kanalı şu an kullanılamıyor." }, 503);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Geçersiz form verisi." }, 400); }
  if (String(body.website ?? "").trim()) return json({ ok: true });

  const action = String(body.action ?? "");
  const email = String(body.email ?? "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Geçerli bir e-posta adresi girin." }, 400);
  }

  const forwarded = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const ip = forwarded || req.headers.get("cf-connecting-ip") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(serviceKey + ":" + ip));
  const ipHash = Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, "0")).join("");
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  if (action === "contact") {
    const name = String(body.name ?? "").trim();
    const topic = String(body.topic ?? "");
    const message = String(body.message ?? "").trim();
    const topics = ["correction", "source_removal", "security", "personal_data"];
    if (!name || name.length > 100 || !topics.includes(topic) || message.length < 10 || message.length > 5000) {
      return json({ error: "Form alanlarını kontrol edin. Mesaj 10–5000 karakter olmalı." }, 400);
    }
    const { error } = await admin.rpc("submit_contact_request", {
      p_full_name: name, p_email: email, p_topic: topic, p_message: message, p_ip_hash: ipHash,
    });
    if (error) {
      if (error.message?.includes("rate_limit")) return json({ error: "Çok sık başvuru yapıldı. Bir süre sonra tekrar deneyin." }, 429);
      console.error("Private contact RPC failed", error.code ?? "unknown");
      return json({ error: "Başvurunuz kaydedilemedi. Lütfen daha sonra tekrar deneyin." }, 503);
    }
    return json({ ok: true });
  }

  if (action === "plus_waitlist") {
    if (body.consent !== true) return json({ error: "Açık rıza seçimi gerekli." }, 400);
    const { error } = await admin.rpc("register_plus_waitlist", {
      p_email: email, p_consent: true, p_consent_version: "plus-waitlist-2026-12-30", p_ip_hash: ipHash,
    });
    if (error) {
      if (error.message?.includes("rate_limit")) return json({ error: "Çok sık kayıt denemesi yapıldı. Bir süre sonra tekrar deneyin." }, 429);
      if (error.message?.includes("consent_required")) return json({ error: "Açık rıza gerekli." }, 400);
      console.error("Private Plus waitlist RPC failed", error.code ?? "unknown");
      return json({ error: "Kayıt yapılamadı. Lütfen daha sonra tekrar deneyin." }, 503);
    }
    return json({ ok: true });
  }
  return json({ error: "Geçersiz işlem." }, 400);
});
