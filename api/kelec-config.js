// Public runtime config only. SUPABASE_ANON_KEY must be the publishable/anon key,
// never the service_role key. This endpoint intentionally returns no server secrets.
export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return res.status(503).json({ error: "Supabase configuration missing" });
  return res.status(200).json({ url: url.replace(/\/$/, ""), key });
}