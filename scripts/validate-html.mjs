import fs from "node:fs";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const errors = [];
const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((m) => m[1]);
const seen = new Set();
for (const id of ids) {
  if (seen.has(id)) errors.push(\`Duplicate HTML id: \${id}\`);
  seen.add(id);
}

const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
let inlineCount = 0;
for (let i = 0; i < scripts.length; i++) {
  const [, attrs, body] = scripts[i];
  if (/\bsrc\s*=/.test(attrs) || !body.trim()) continue;
  inlineCount++;
  try {
    // Parse only; never execute page code in CI.
    new Function(body);
  } catch (error) {
    errors.push(\`Inline script \${i + 1}: \${error.message}\`);
  }
}

for (const required of [
  'id="garageForm"',
  'id="aiForm"',
  'id="reportFeed"',
  'id="notificationList"',
  'id="vehicleForm"',
]) {
  if (!html.includes(required)) errors.push(\`Missing required UI element: \${required}\`);
}

if (inlineCount < 2) errors.push("Expected the Supabase app scripts to be present.");
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(\`CARPULSE validation passed: \${inlineCount} inline scripts parsed, \${ids.length} unique IDs checked.\`);
