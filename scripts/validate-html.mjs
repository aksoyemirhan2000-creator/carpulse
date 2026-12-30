import fs from "node:fs";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const errors = [];
const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((m) => m[1]);
const seen = new Set();
for (const id of ids) {
  if (seen.has(id)) errors.push("Duplicate HTML id: " + id);
  seen.add(id);
}

const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
let inlineCount = 0;
for (let i = 0; i < scripts.length; i++) {
  const attrs = scripts[i][1];
  const body = scripts[i][2];
  if (/\bsrc\s*=/.test(attrs) || !body.trim()) continue;
  inlineCount++;
  try {
    new Function(body);
  } catch (error) {
    errors.push("Inline script " + (i + 1) + ": " + error.message);
  }
}

for (const required of [
  'id="garageForm"',
  'id="aiForm"',
  'id="reportFeed"',
  'id="notificationList"',
  'id="vehicleForm"',
  'id="vehiclePane-external"',
  'id="guestTriageForm"',
  'id="guestTriageSymptoms"',
  'id="moderationPanel"',
  'id="moderationQueue"',
]) {
  if (!html.includes(required)) errors.push("Missing required UI element: " + required);
}

if (inlineCount < 2) errors.push("Expected the Supabase app scripts to be present.");

const accountHtml = fs.readFileSync(new URL("../hesabim.html", import.meta.url), "utf8");
if (!accountHtml.includes('id="accountWorkspace"') || !accountHtml.includes('data-account-tab="profile"')) errors.push("Account dashboard sections are incomplete.");
if (!accountHtml.includes('name="publishedDisposition"') || !accountHtml.includes('id="exportJson"')) errors.push("Account privacy controls or export actions are missing.");
const accountJs = fs.readFileSync(new URL("./account.js", import.meta.url), "utf8");
try { new Function(accountJs); } catch (error) { errors.push("Account dashboard JavaScript: " + error.message); }
for (const file of ["api/account/index.js", "api/account/export.js", "api/account/delete.js"]) {
  try {
    const source = fs.readFileSync(new URL("../" + file, import.meta.url), "utf8");
    new Function(source.replace("export default async function handler", "async function handler"));
  } catch (error) { errors.push(file + ": " + error.message); }
}
if (!fs.existsSync(new URL("../supabase/migrations/202611290011_account_privacy_reminders.sql", import.meta.url))) errors.push("Missing account privacy/reminders migration.");

const api = fs.readFileSync(new URL("../api/vehicle.js", import.meta.url), "utf8");
try {
  new Function(api.replace("export default async function handler", "async function handler"));
} catch (error) {
  errors.push("Vehicle SSR API syntax: " + error.message);
}
try {
  const sitemapApi = fs.readFileSync(new URL("../api/sitemap.js", import.meta.url), "utf8");
  new Function(sitemapApi.replace("export default async function handler", "async function handler"));
} catch (error) {
  errors.push("Sitemap API syntax: " + error.message);
}
try {
  JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
} catch (error) {
  errors.push("vercel.json: " + error.message);
}
for (const file of ["gizlilik.html", "kullanim-kosullari.html", "icerik-moderasyonu.html", "robots.txt", "sitemap.xml", "content-templates/model-page-editorial-checklist.md", "docs/moderation-setup.md", "supabase/functions/moderate-content/index.ts"]) {
  if (!fs.existsSync(new URL("../" + file, import.meta.url))) errors.push("Missing SEO/legal file: " + file);
}
if (!html.includes('class="catalog-tabs app-bottom-nav"') || !html.includes("main.appendChild(panel)")) {
  errors.push("Tab navigation must mount tab panels inside main.");
}
if (!html.includes("<footer>") || !html.includes("</footer>")) errors.push("Footer markup is incomplete.");
if (!html.includes("external_forum_records") || !html.includes("Dış kaynak · ") ||
    !html.includes("doğrulanmış arıza istatistiği sayılmaz")) {
  errors.push("External forum archive must remain separately labeled with the required disclaimer.");
}
if (!html.includes('data-vehicle-tab="external"')) errors.push("Missing external forum vehicle tab.");
const guestSection = html.indexOf('id="guestTriage"');
const memberSection = html.indexOf('id="communityApp"');
if (guestSection < 0 || (memberSection >= 0 && guestSection > memberSection)) errors.push("Guest triage must be available outside the member-only workspace.");
if (!html.includes("localVehicleTriage") || !html.includes("carpulse_guest_triage_v1")) errors.push("Guest triage logic or two-use guard is missing.");

const adminHtml = fs.readFileSync(new URL("../yonetim.html", import.meta.url), "utf8");
if (!adminHtml.includes('id="adminWorkspace"') || !adminHtml.includes('id="adminQueue"')) errors.push("Management dashboard sections are incomplete.");
if (!adminHtml.includes('functions.invoke("moderate-content"')) errors.push("Management dashboard must use the protected moderation Edge Function.");
for (const match of adminHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  if (/\bsrc\s*=/.test(match[1]) || !match[2].trim()) continue;
  try { new Function(match[2]); } catch (error) { errors.push("Management dashboard JavaScript: " + error.message); }
}
const pricingHtml = fs.readFileSync(new URL("../planlar.html", import.meta.url), "utf8");
if (!fs.readFileSync(new URL("../sitemap.xml", import.meta.url), "utf8").includes("/planlar.html")) errors.push("Membership page must be included in the sitemap.");
if (!pricingHtml.includes("CARPULSE Plus") || !pricingHtml.includes("Ödeme henüz açılmadı") || !pricingHtml.includes("kart bilgisi alınmıyor")) errors.push("Membership page must clearly disclose that paid checkout is not active.");
if (!html.includes('"/hesabim.html"') || !html.includes('id="adminShortcut"')) errors.push("Main navigation must expose the account and role-gated management destinations.");

const planHtml = fs.readFileSync(new URL("../planlar.html", import.meta.url), "utf8");
const contactHtml = fs.readFileSync(new URL("../iletisim.html", import.meta.url), "utf8");
for (const [file, source] of [["planlar.html", planHtml], ["iletisim.html", contactHtml]]) {
  let index = 0;
  for (const match of source.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)) {
    if (/\\bsrc\\s*=/.test(match[1]) || !match[2].trim()) continue;
    index++;
    try { new Function(match[2]); } catch (error) { errors.push(file + " inline script " + index + ": " + error.message); }
  }
}
for (const forbidden of ["VARSAYIM", "Vercel ortamı", "taslaktır"]) {
  if (contactHtml.includes(forbidden)) errors.push("Contact page still contains placeholder wording: " + forbidden);
}
for (const required of ['name="name"', 'name="email"', 'name="topic"', 'name="message"', "contact-submit"]) {
  if (!contactHtml.includes(required)) errors.push("Contact form is missing " + required);
}
for (const required of ["GELİŞMİŞ ÖZELLİKLER", "Maliyet hesaplayıcıları", "₺0", "Üyelikten bağımsız deneme", "plusWaitlist", "Açık rıza", "Ödeme henüz açılmadı"]) {
  if (!planHtml.includes(required)) errors.push("Membership page is missing " + required);
}
if (!html.includes('id="vehicle-report"') || !html.includes('data-report-tab="nhtsa"') || !html.includes('data-report-tab="tsb"')) errors.push("Unified vehicle report tabs are incomplete.");
if (!html.includes('id="aiProviderDisclosure"') || !html.includes('functions.invoke("ai-status"') || !html.includes('functions.invoke("diagnose"')) errors.push("AI transfer disclosure or quota check is missing.");
if (!html.includes('id="communityApp" hidden')) errors.push("Member-only workspace must be hidden before authentication.");
for (const file of ["gizlilik.html", "kvkk.html"]) {
  const source = fs.readFileSync(new URL("../" + file, import.meta.url), "utf8");
  if (!source.includes("hukukçu incelemesi") || !source.includes("nihai")) errors.push(file + " must clearly remain a non-final legal working notice.");
}
for (const file of ["docs/PRIVACY_OWNER_QUESTIONS_TR.md", "docs/POPULAR_MODELS_SOURCE_REVIEW_PENDING_APPROVAL.md", "docs/ADMIN_PRIVATE_SUBMISSIONS_SQL.md", "supabase/functions/contact-submit/index.ts", "supabase/functions/account-delete/index.ts", "supabase/functions/ai-status/index.ts"]) {
  if (!fs.existsSync(new URL("../" + file, import.meta.url))) errors.push("Missing new compliance/feature artifact: " + file);
}
if (!fs.readFileSync(new URL("./account.js", import.meta.url), "utf8").includes('functions.invoke("account-delete"')) errors.push("Account deletion must use the authenticated Edge Function.");

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("CARPULSE validation passed: " + inlineCount + " main inline scripts parsed, " + ids.length + " IDs checked, account/admin/pricing routes verified.");
