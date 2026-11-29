const SUPABASE_URL = "https://flzwunfqbxjpovenufsw.supabase.co";
const SUPABASE_KEY = "sb_publishable_zHd85e86rKD7I2Kj0L9EaQ_6o0PtIpy";
const slug = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ı/g,"i").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function rows(table, query) {
 const url = SUPABASE_URL + "/rest/v1/" + table + "?" + query;
 const res = await fetch(url,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});
 if(!res.ok) throw new Error("catalog query failed: "+table+" "+res.status);
 return res.json();
}
export default async function handler(req,res){
 try{
  const b=slug(req.query.brand), m=slug(req.query.model), e=slug(req.query.engine);
  if(!b||!m||!e){res.status(400).send("Missing vehicle slug");return;}
  const brands=await rows("brands","select=id,name&limit=500");
  const brand=brands.find(x=>slug(x.name)===b);
  if(!brand){res.status(404).send("Araç markası katalogda bulunamadı.");return;}
  const models=await rows("vehicle_models","select=id,name,brand_id&brand_id=eq."+encodeURIComponent(brand.id)+"&limit=2000");
  const model=models.find(x=>slug(x.name)===m);
  if(!model){res.status(404).send("Araç modeli katalogda bulunamadı.");return;}
  const variants=await rows("vehicle_variants","select=id,generation_name,engine_name,fuel_type,transmission,year_from,year_to,power_hp,displacement_cc,drivetrain,torque_nm&model_id=eq."+encodeURIComponent(model.id)+"&limit=2000");
  const variant=variants.find(x=>slug([x.generation_name,x.engine_name].filter(Boolean).join(" "))===e)
    || variants.find(x=>slug(x.engine_name)===e)
    || variants.find(x=>slug(x.generation_name)===e);
  if(!variant){res.status(404).send("Motor/versiyon katalogda bulunamadı.");return;}
  const title=[brand.name,model.name,variant.generation_name,variant.engine_name].filter(Boolean).join(" ");
  const canonical="https://carpulse-mu.vercel.app/"+b+"/"+m+"/"+e;
  const facts=[["Model yılları",variant.year_from&&variant.year_to?variant.year_from+"–"+variant.year_to:(variant.year_from||variant.year_to)],["Güç",variant.power_hp?variant.power_hp+" HP":null],["Motor hacmi",variant.displacement_cc?variant.displacement_cc+" cc":null],["Yakıt",variant.fuel_type],["Şanzıman",variant.transmission],["Çekiş",variant.drivetrain],["Tork",variant.torque_nm?variant.torque_nm+" Nm":null]].filter(x=>x[1]);
  const html=`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | CARPULSE araç dosyası</title><meta name="robots" content="${facts.length>=2?"index,follow":"noindex,follow"}"><meta name="description" content="${esc(title)} teknik katalog bilgileri, sürücü deneyimleri, teknik kayıtlar ve güvenlik kaynakları. Kaynak ve veri sınırlarını inceleyin."><link rel="canonical" href="${canonical}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)} | CARPULSE"><meta property="og:description" content="Araç teknik bilgileri ve kaynaklı sürücü deneyimleri."><meta property="og:url" content="${canonical}"><script type="application/ld+json">${JSON.stringify({"@context":"https://schema.org","@type":"Vehicle","name":title,"brand":{"@type":"Brand","name":brand.name},"model":model.name,"vehicleEngine":variant.engine_name||undefined,"fuelType":variant.fuel_type||undefined,"vehicleTransmission":variant.transmission||undefined,"vehicleModelDate":variant.year_from||undefined,"url":canonical})}</script><style>body{margin:0;background:#080808;color:#eee;font:16px/1.65 system-ui}.wrap{max-width:900px;margin:50px auto;padding:0 22px}.card{background:#151515;border:1px solid #444;border-radius:15px;padding:22px;margin:18px 0}.muted{color:#bbb}a{color:#fff}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.fact{padding:12px;background:#202020;border-radius:9px}.fact small{display:block;color:#bbb}.btn{display:inline-block;background:#fff;color:#111;padding:12px 16px;border-radius:9px;font-weight:700;text-decoration:none}</style></head><body><main class="wrap"><a href="/">CARPULSE</a><p class="muted">ARAÇ DOSYASI · KATALOG VERİSİ</p><h1>${esc(title)}</h1><section class="card"><h2>Teknik katalog bilgileri</h2><div class="grid">${facts.map(([k,v])=>'<div class="fact"><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join("")||'<p>Bu versiyon için teknik özellik alanları boş.</p>'}</div><p class="muted">Özellikler katalog kaydından gelir. Boş alanlar tahmin edilmez. Pazar ve donanım farklılıkları bulunabilir.</p></section><section class="card"><h2>Sürücü deneyimleri ve güvenlik kayıtları</h2><p class="muted">Bu araç için yayımlanmış CARPULSE bildirimi veya doğrulanmış yerel kayıt bulunmayabilir. Kayıt bulunmaması, sorun olmadığı anlamına gelmez. Resmî geri çağırma kontrolü araç/VIN ve ilgili ülke üzerinden ayrıca yapılmalıdır.</p><a class="btn" href="/?vehicle=${encodeURIComponent(title)}">CARPULSE kataloğunda aç</a></section><p class="muted">CARPULSE teknik katalog · Kesin ekspertiz veya arıza teşhisi değildir.</p><a href="/veri-nasil-calisir.html">Veri nasıl çalışır?</a> · <a href="/gizlilik.html">Gizlilik</a> · <a href="/kullanim-kosullari.html">Kullanım koşulları</a></main></body></html>`;
  res.setHeader("Cache-Control","public, s-maxage=3600, stale-while-revalidate=86400");
  res.setHeader("Content-Type","text/html; charset=utf-8");res.status(200).send(html);
 }catch(err){console.error(err);res.status(500).send("Araç dosyası şu anda yüklenemiyor.");}
}