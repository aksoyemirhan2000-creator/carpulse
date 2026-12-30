import crypto from "node:crypto";

const ORIGIN = "https://carpulse-mu.vercel.app";
const CONSENT_VERSION = "plus-waitlist-2026-12-30";
const json = (res, status, body) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
};

export default async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  const requestOrigin = String(req.headers.origin || "");
  const deploymentOrigin = process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "";
  const configuredOrigin = process.env.APP_ORIGIN || "";
  if (![ORIGIN, deploymentOrigin, configuredOrigin].filter(Boolean).includes(requestOrigin)) {
    return json(res, 403, { error: "Origin not allowed" });
  }

  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return json(res, 503, { error: "Başvuru kanalı şu an kullanılamıyor." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  // Honeypot field: silently accept bot submissions without storing them.
  if (String(body.website || "").trim()) return json(res, 200, { ok: true });
  const action = String(body.action || "");
  const email = String(body.email || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json(res, 400, { error: "Geçerli bir e-posta adresi girin." });
  }

  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const ip = forwarded || String(req.headers["x-real-ip"] || "unknown");
  const ipHash = crypto.createHash("sha256").update(serviceKey + ":" + ip).digest("hex");
  const root = url.replace(/\/$/, "");
  const headers = { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" };

  try {
    let rpc, args;
    if (action === "contact") {
      const name = String(body.name || "").trim();
      const topic = String(body.topic || "");
      const message = String(body.message || "").trim();
      const topics = ["correction", "source_removal", "security", "personal_data"];
      if (!name || name.length > 100 || !topics.includes(topic) || message.length < 10 || message.length > 5000) {
        return json(res, 400, { error: "Form alanlarını kontrol edin. Mesaj 10–5000 karakter olmalı." });
      }
      rpc = "submit_contact_request";
      args = { p_full_name: name, p_email: email, p_topic: topic, p_message: message, p_ip_hash: ipHash };
    } else if (action === "plus_waitlist") {
      if (body.consent !== true) return json(res, 400, { error: "Açık rıza seçimi gerekli." });
      rpc = "register_plus_waitlist";
      args = { p_email: email, p_consent: true, p_consent_version: CONSENT_VERSION, p_ip_hash: ipHash };
    } else {
      return json(res, 400, { error: "Geçersiz işlem." });
    }

    const response = await fetch(root + "/rest/v1/rpc/" + rpc, {
      method: "POST", headers, body: JSON.stringify(args)
    });
    if (!response.ok) {
      const detail = await response.text();
      if (detail.includes("rate_limit")) return json(res, 429, { error: "Çok sık başvuru yapıldı. Bir süre sonra tekrar deneyin." });
      if (detail.includes("consent_required")) return json(res, 400, { error: "Açık rıza gerekli." });
      console.error("CARPULSE private form submission failed", response.status);
      return json(res, 503, { error: "Başvurunuz kaydedilemedi. Lütfen daha sonra tekrar deneyin." });
    }
    return json(res, 200, { ok: true });
  } catch {
    return json(res, 503, { error: "Başvuru kanalı şu an kullanılamıyor." });
  }
}
