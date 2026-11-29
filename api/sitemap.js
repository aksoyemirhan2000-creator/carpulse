const SUPABASE_URL="https://flzwunfqbxjpovenufsw.supabase.co";
const SUPABASE_KEY="sb_publishable_zHd85e86rKD7I2Kj0L9EaQ_6o0PtIpy";
const slug=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ı/g,"i").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
async function rows(table,query){const r=await fetch(SUPABASE_URL+"/rest/v1/"+table+"?"+query,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});if(!r.ok)throw new Error("Catalog unavailable");return r.json();}
const candidates=["Renault|Clio","Fiat|Egea","Toyota|Corolla","Hyundai|i20","Renault|Megane","Togg|T10X","Togg|T10F","Dacia|Duster","Peugeot|208","Peugeot|2008","Citroën|CITROEN C3","Opel|Corsa","Opel|Astra","Volkswagen|Golf","Volkswagen|Polo","Volkswagen|Passat","Škoda|SKODA Octavia","Honda|Civic","Honda|HR-V","Nissan|Qashqai","Ford|Focus","Ford|Puma","BMW|3 Series","Mercedes-Benz|MERCEDES BENZ C-Class","Tesla|Model Y"];
export default async function handler(req,res){
 try{
  const [brands,models]=await Promise.all([rows("brands","select=id,name&limit=500"),rows("vehicle_models","select=id,brand_id,name&limit=5000")]);
  const targets=[];
  for(const pair of candidates){const [bn,mn]=pair.split("|");const b=brands.find(x=>slug(x.name)===slug(bn));if(!b)continue;const m=models.find(x=>x.brand_id===b.id&&slug(x.name)===slug(mn));if(m)targets.push({b,m});}
  const ids=targets.map(x=>x.m.id);
  if(!ids.length){res.setHeader("Content-Type","application/xml");res.status(200).send('<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');return;}
  const variants=await rows("vehicle_variants","select=model_id,generation_name,engine_name,year_from,year_to,power_hp,displacement_cc,fuel_type,transmission,drivetrain,torque_nm&model_id=in.("+ids.join(",")+")&limit=5000");
  const urls=[];
  for(const v of variants){
   const facts=[v.year_from||v.year_to,v.power_hp,v.displacement_cc,v.fuel_type,v.transmission,v.drivetrain,v.torque_nm].filter(Boolean);
   if(facts.length<2)continue;
   const t=targets.find(x=>x.m.id===v.model_id);if(!t)continue;
   const engine=slug([v.generation_name,v.engine_name].filter(Boolean).join(" "))||slug(v.engine_name||v.generation_name);
   if(!engine)continue;
   urls.push("https://carpulse-mu.vercel.app/"+slug(t.b.name)+"/"+slug(t.m.name)+"/"+engine);
  }
  const unique=[...new Set(urls)];
  const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+unique.map(u=>'<url><loc>'+u+'</loc></url>').join("")+'</urlset>';
  res.setHeader("Content-Type","application/xml; charset=utf-8");res.setHeader("Cache-Control","public, s-maxage=3600, stale-while-revalidate=86400");res.status(200).send(xml);
 }catch(e){console.error(e);res.status(503).send("Sitemap temporarily unavailable");}
}