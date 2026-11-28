import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "https://carpulse-mu.vercel.app",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=900"
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: cors });
  const url = new URL(req.url);
  const make = (url.searchParams.get("make") || "").trim().slice(0, 50);
  const model = (url.searchParams.get("model") || "").trim().slice(0, 60);
  const year = Number(url.searchParams.get("year"));
  const nowYear = new Date().getUTCFullYear();
  if (!/^[a-zA-Z0-9 .'-]{2,50}$/.test(make) || !/^[a-zA-Z0-9 .'-]{1,60}$/.test(model) || !Number.isInteger(year) || year < 1980 || year > nowYear + 1) {
    return new Response(JSON.stringify({ error: "Marka, model ve geçerli model yılı gerekli." }), { status: 400, headers: cors });
  }
  const qs = new URLSearchParams({ make, model, modelYear: String(year) });
  try {
    const [complaintsRes, recallsRes] = await Promise.all([
      fetch("https://api.nhtsa.gov/complaints/complaintsByVehicle?" + qs.toString(), { headers: { "Accept": "application/json" } }),
      fetch("https://api.nhtsa.gov/recalls/recallsByVehicle?" + qs.toString(), { headers: { "Accept": "application/json" } })
    ]);
    if (!complaintsRes.ok) throw new Error("NHTSA complaints API returned " + complaintsRes.status);
    const complaintsJson = await complaintsRes.json();
    const recallsJson = recallsRes.ok ? await recallsRes.json() : { results: [] };
    const complaints = (complaintsJson.results || []).slice(0, 250).map((x: Record<string, unknown>) => ({
      odiNumber: x.odiNumber, date: x.dateOfIncident, dateAdded: x.dateAdded,
      component: x.components, summary: x.summary, mileage: x.mileage,
      crash: x.crash, fire: x.fire, injuries: x.numberOfInjuries,
      deaths: x.numberOfDeaths, state: x.city ? [x.city, x.state].filter(Boolean).join(", ") : x.state
    }));
    const recalls = (recallsJson.results || []).slice(0, 100).map((x: Record<string, unknown>) => ({
      campaignNumber: x.NHTSACampaignNumber, manufacturer: x.Manufacturer,
      component: x.Component, summary: x.Summary, consequence: x.Conequence,
      remedy: x.Remedy, reportDate: x.ReportReceivedDate, affected: x.PotentiallyAffected
    }));
    return new Response(JSON.stringify({
      source: "NHTSA ODI (United States)",
      sourceUrl: "https://www.nhtsa.gov/nhtsa-datasets-and-apis",
      make, model, modelYear: year,
      complaintCount: complaintsJson.count ?? complaints.length,
      complaints, recallCount: recallsJson.Count ?? recalls.length, recalls,
      caveat: "Şikâyetler tüketici beyanıdır; tek başına doğrulanmış üretim hatası veya Türkiye'deki araçlarda görülme sıklığı anlamına gelmez. ABD pazarı verisidir."
    }), { headers: cors });
  } catch (error) {
    return new Response(JSON.stringify({ error: "Resmî NHTSA verisi şu anda alınamadı.", detail: String(error) }), { status: 502, headers: cors });
  }
});