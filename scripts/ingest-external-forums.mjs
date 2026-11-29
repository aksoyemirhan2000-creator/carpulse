#!/usr/bin/env node
/**
 * CARPULSE external forum ingestion.
 * It does nothing unless a source has independently verified robots + terms permission.
 * No HTML/body text is persisted. Summaries are generated only with --enable-llm.
 */
import fs from "node:fs/promises";
import process from "node:process";

const BASE=(process.env.SUPABASE_URL??"").replace(/\/$/,"");
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY;
const ANON=process.env.SUPABASE_ANON_KEY;
const ADMIN_JWT=process.env.SUPABASE_ADMIN_JWT;
const CONTACT=process.env.CRAWLER_CONTACT_EMAIL;
const UA="CARPULSEForumIngest/1.0 (+mailto:"+String(CONTACT??"").trim()+")";
const CACHE_PATH=process.env.FORUM_CACHE_PATH??".cache/forum-ingest-cache.json";
const WAIT_MS=2500;
const args=process.argv.slice(2);
const ENABLE_LLM=args.includes("--enable-llm");
const OPENAI_KEY=process.env.OPENAI_API_KEY;
const OPENAI_MODEL=process.env.OPENAI_MODEL??"gpt-4.1-mini";
const ENDPOINT=BASE+"/functions/v1/external-forum-admin";
const CATEGORIES=["Motor","Şanzıman","Elektrik / Elektronik","Soğutma","Fren","Süspansiyon","Kaporta / İç trim","Diğer"];
const issueTerms=/arıza|sorun|problem|ses|titreşim|hararet|kaçak|arıza lambası|arıza kodu|şanzıman|motor|fren|debriyaj|direksiyon|elektrik|elektronik|soğutma|süspansiyon/i;
let lastRequest=0;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function polite(){const wait=WAIT_MS-(Date.now()-lastRequest);if(wait>0)await delay(wait);lastRequest=Date.now();}
async function fetchRetry(url,headers={}){
 let attempt=0;
 while(attempt<5){
  await polite();
  try{
   const response=await fetch(url,{headers,redirect:"manual",signal:AbortSignal.timeout(20000)});
   if(response.status===429||response.status>=500){attempt++;await delay(Math.min(60000,2500*Math.pow(2,attempt)));continue;}
   return response;
  }catch(e){attempt++;if(attempt>=5)throw e;await delay(Math.min(60000,2500*Math.pow(2,attempt)));}
 }
 throw new Error("Retry limit reached");
}
function decode(s){return String(s??"").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)));}
function stripHtml(html){
 return decode(String(html).replace(/<(script|style|nav|header|footer|aside|form)[^>]*>[\s\S]*?<\/\1>/gi," ")
 .replace(/<(?:div|span|p)[^>]*(?:class|id)=["'][^"']*(?:author|username|avatar|profile|signature|user-info)[^"']*["'][^>]*>[\s\S]*?<\/(?:div|span|p)>/gi," ")
 .replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi,"\n").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim()).slice(0,12000);
}
function redact(text){
 return text
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,"[kişisel veri çıkarıldı]")
  .replace(/(?:\+?90|0)?\s*\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}/g,"[kişisel veri çıkarıldı]")
  .replace(/\b[A-Z]{2}\s?\d{2,3}\s?[A-Z]{1,3}\s?\d{2,4}\b/gi,"[kişisel veri çıkarıldı]")
  .replace(/\b[A-HJ-NPR-Z0-9]{17}\b/gi,"[kişisel veri çıkarıldı]")
  .replace(/(?:kullanıcı adı|kullanici adi|üye adı|uye adi|nick|nickname)\s*[:：]?\s*[\w.-]+/gi,"")
  .replace(/\b(?:instagram|facebook|whatsapp)\s*(?:kullanıcı adı|hesap|numara)?\s*[:：]?\s*\S+/gi,"")
  .slice(0,8000);
}
function piiDetected(text){return /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)||/(?:\+?90|0)?\s*\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}/.test(text)||/\b[A-HJ-NPR-Z0-9]{17}\b/i.test(text)||/\b[A-Z]{2}\s?\d{2,3}\s?[A-Z]{1,3}\s?\d{2,4}\b/i.test(text);}
function categoryFor(text){const t=text.toLocaleLowerCase("tr");if(/şanzıman|vites|debriyaj|şanziman/.test(t))return "Şanzıman";if(/fren|abs|balata/.test(t))return "Fren";if(/hararet|radyatör|termostat|soğutma|antifriz/.test(t))return "Soğutma";if(/elektrik|elektronik|akü|sensör|multimedya|ekran|ecu/.test(t))return "Elektrik / Elektronik";if(/süspansiyon|amortisör|salıncak|rot başı/.test(t))return "Süspansiyon";if(/kaporta|trim|torpido|kapı|cam|trim sesi/.test(t))return "Kaporta / İç trim";if(/motor|yağ yakma|turbo|enjektör|triger/.test(t))return "Motor";return "Diğer";}
function robotsAllows(txt,url,ua){
 const groups=[];let current=null;
 for(const raw of txt.split(/\r?\n/)){const line=raw.split("#")[0].trim();if(!line)continue;const i=line.indexOf(":");if(i<0)continue;const key=line.slice(0,i).trim().toLowerCase(),val=line.slice(i+1).trim();
  if(key==="user-agent"){if(!current||current.rules.length){current={agents:[],rules:[]};groups.push(current);}current.agents.push(val.toLowerCase());}
  else if(current&&(key==="allow"||key==="disallow")&&val)current.rules.push({allow:key==="allow",path:val});
 }
 const token=ua.split("/")[0].toLowerCase();
 const matched=groups.filter(g=>g.agents.includes(token));
 const selected=matched.length?matched:groups.filter(g=>g.agents.includes("*"));
 const path=url.pathname+url.search;
 const rules=selected.flatMap(g=>g.rules).filter(r=>{const anchored=r.path.endsWith("$");const parts=(anchored?r.path.slice(0,-1):r.path).split("*");let pos=0;for(const part of parts){const idx=path.indexOf(part,pos);if(idx<0||(pos===0&&idx!==0))return false;pos=idx+part.length;}return !anchored||pos===path.length;}).sort((a,b)=>b.path.replaceAll("*","").replaceAll("$","").length-a.path.replaceAll("*","").replaceAll("$","").length);
 return !rules.length||rules[0].allow;
}
async function readCache(){try{return JSON.parse(await fs.readFile(CACHE_PATH,"utf8"));}catch{return {};}}
async function writeCache(cache){await fs.mkdir(CACHE_PATH.split("/").slice(0,-1).join("/")||".",{recursive:true});await fs.writeFile(CACHE_PATH,JSON.stringify(cache,null,2));}
async function rest(path){const r=await fetch(BASE+"/rest/v1/"+path,{headers:{apikey:SERVICE,Authorization:"Bearer "+SERVICE}});if(!r.ok)throw new Error("Supabase REST "+r.status+" "+await r.text());return r.json();}
async function admin(payload){const r=await fetch(ENDPOINT,{method:"POST",headers:{apikey:ANON,Authorization:"Bearer "+ADMIN_JWT,"Content-Type":"application/json"},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error("Admin API "+r.status+": "+JSON.stringify(d));return d;}
function parseFeed(xml,kind){
 const out=[];
 if(kind==="sitemap"){for(const m of xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi))out.push({url:decode(m[1].trim())});return out;}
 const blocks=[...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)];
 for(const b of blocks){const x=b[2];const title=decode((x.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]??"").replace(/<!\[CDATA\[|\]\]>/g,"").replace(/<[^>]+>/g,"").trim());
  let link=x.match(/<link[^>]*href=["']([^"']+)/i)?.[1]??x.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1]??x.match(/<guid[^>]*>([\s\S]*?)<\/guid>/i)?.[1];
  const date=x.match(/<(?:pubDate|published|updated|dc:date)[^>]*>([\s\S]*?)<\/(?:pubDate|published|updated|dc:date)>/i)?.[1];
  const parsedDate=date&&!Number.isNaN(Date.parse(date))?new Date(date).toISOString():null;
  if(link)out.push({url:decode(link.trim()),title,published_at:parsedDate});
 }
 return out;
}
function meta(html,name){const tags=[...html.matchAll(/<meta\b[^>]*>/gi)].map(x=>x[0]);const tag=tags.find(x=>{const a=x.match(/\b(?:property|name)=["']([^"']+)["']/i);return a?.[1]===name;});return decode(tag?.match(/\bcontent=["']([^"']*)["']/i)?.[1]??"");}
function pageFields(html,url,feedItem){
 const title=meta(html,"og:title")||decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g,"").trim()??feedItem.title??"");
 const date=meta(html,"article:published_time")||html.match(/<time[^>]+datetime=["']([^"']+)/i)?.[1]||feedItem.published_at||null;
 const article=html.match(/<(?:article|main)[^>]*>([\s\S]*?)<\/(?:article|main)>/i)?.[1]??html;
 const body=redact(stripHtml(article));
 return {title:title.slice(0,240),published_at:date&& !Number.isNaN(Date.parse(date))?new Date(date).toISOString():null,body};
}
async function summarize(title,body){
 const prompt=`CARPULSE external-forum metadata summarizer. Output only JSON: {"summary":"...","category":"...","brand":"...","model":"...","engine":"...","model_year_from":null,"model_year_to":null,"mileage_km":null}.
Rules: Use only explicit facts in input. Never infer vehicle/model/engine/year/mileage. If unknown use null or empty string. Summary must be Turkish, at most two original sentences, no verbatim phrases from source, no usernames or personal data, no diagnosis certainty. Do not label a problem chronic/common based on one discussion. Category must be one of: ${CATEGORIES.join(", ")}. Source title and redacted body:
TITLE: ${title}
TEXT: ${body.slice(0,7000)}`;
 const r=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:"Bearer "+OPENAI_KEY,"Content-Type":"application/json"},body:JSON.stringify({model:OPENAI_MODEL,input:prompt,text:{format:{type:"json_object"}},max_output_tokens:500})});
 if(!r.ok)throw new Error("LLM request failed "+r.status);
 const d=await r.json();const txt=(d.output??[]).flatMap(x=>x.content??[]).filter(x=>x.type==="output_text").map(x=>x.text).join("");
 return JSON.parse(txt);
}
function norm(value){return String(value??"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLocaleLowerCase("tr").replace(/[^a-z0-9]+/g," ").trim();}
async function catalogMatch(item,brands,models,variants){
 const brand=brands.find(b=>norm(b.name)===norm(item.brand_hint));
 const model=brand&&models.find(m=>m.brand_id===brand.id&&norm(m.name)===norm(item.model_hint));
 if(!brand||!model)return {brand_id:null,model_id:null,engine_id:null,match_confidence:"none"};
 const engine=item.engine_hint?variants.find(v=>v.model_id===model.id&&norm(v.engine_name)===norm(item.engine_hint)):null;
 return engine?{brand_id:brand.id,model_id:model.id,engine_id:engine.id,match_confidence:"high"}:{brand_id:brand.id,model_id:model.id,engine_id:null,match_confidence:"medium"};
}
function hasLongVerbatim(source,summary){
 const normalize=s=>norm(s).split(" ").filter(Boolean);
 const a=normalize(source),b=normalize(summary);
 if(b.length<7)return false;
 const grams=new Set();for(let i=0;i<=a.length-7;i++)grams.add(a.slice(i,i+7).join(" "));
 for(let i=0;i<=b.length-7;i++)if(grams.has(b.slice(i,i+7).join(" ")))return true;
 return false;
}
function similarTitle(a,b){
 const aa=new Set(norm(a).split(" ").filter(x=>x.length>2)),bb=new Set(norm(b).split(" ").filter(x=>x.length>2));
 if(!aa.size||!bb.size)return false;let overlap=0;for(const x of aa)if(bb.has(x))overlap++;
 return overlap/Math.min(aa.size,bb.size)>=0.85;
}
async function main(){
 if(!BASE||!SERVICE||!ANON||!ADMIN_JWT)throw new Error("Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY and SUPABASE_ADMIN_JWT.");
 if(!CONTACT||!/.+@.+\..+/.test(CONTACT))throw new Error("CRAWLER_CONTACT_EMAIL is required for an identifiable User-Agent.");
 if(ENABLE_LLM&&!OPENAI_KEY)throw new Error("--enable-llm requires OPENAI_API_KEY.");
 const cache=await readCache();
 const sources=await rest("external_forum_sources?select=*&fetch_enabled=eq.true&robots_status=eq.allowed&terms_status=eq.approved");
 if(!sources.length){console.log("No eligible sources. No network crawling performed. All candidate sources remain disabled pending robots.txt and terms verification.");return;}
 const [brands,models,variants]=await Promise.all([rest("brands?select=id,name&limit=500"),rest("vehicle_models?select=id,brand_id,name&limit=5000"),rest("vehicle_variants?select=id,model_id,engine_name&limit=50000")]);
 let staged=0;
 for(const source of sources){
  try{
   if(!source.discovery_url||!["rss","sitemap"].includes(source.discovery_type))continue;
   const robotsRes=await fetchRetry(source.robots_url,{"User-Agent":UA});
   if(!robotsRes.ok){console.log("SKIP robots unavailable:",source.source_site,robotsRes.status);continue;}
   const robots=await robotsRes.text();
   const feedUrl=new URL(source.discovery_url);
   if(!robotsAllows(robots,feedUrl,UA)){console.log("SKIP robots disallow:",source.source_site);continue;}
   const feed=await fetchRetry(source.discovery_url,{"User-Agent":UA,"If-None-Match":cache[source.discovery_url]?.etag??"","If-Modified-Since":cache[source.discovery_url]?.lastModified??""});
   if(feed.status===304)continue;
   if(!feed.ok)throw new Error("Feed HTTP "+feed.status);
   cache[source.discovery_url]={etag:feed.headers.get("etag"),lastModified:feed.headers.get("last-modified"),checkedAt:new Date().toISOString()};
   const items=parseFeed(await feed.text(),source.discovery_type).filter(x=>x.url&&(source.discovery_type==="sitemap"||issueTerms.test(x.title??""))).slice(0,50);
   for(const item of items){
    let u;try{u=new URL(item.url);}catch{continue;}
    if(u.protocol!=="https:"||u.hostname!==new URL(source.base_url).hostname)continue;
    const topicRobots=new URL(source.robots_url);if(!robotsAllows(robots,u,UA))continue;
    if(cache[u.href]?.seen)continue;
    const page=await fetchRetry(u.href,{"User-Agent":UA});
    if(page.status===404||page.status===410){cache[u.href]={seen:true,linkStatus:"needs_check",checkedAt:new Date().toISOString()};continue;}
    if(!page.ok){cache[u.href]={seen:true,linkStatus:"needs_check",checkedAt:new Date().toISOString()};continue;}
    const fields=pageFields(await page.text(),u.href,item);
    if(!fields.title||!issueTerms.test(fields.title+" "+fields.body)){cache[u.href]={seen:true,checkedAt:new Date().toISOString()};continue;}
    if(!ENABLE_LLM){console.log("DISCOVERED (not ingested; summary requires manual/LLM review):",u.href);cache[u.href]={discovered:true,checkedAt:new Date().toISOString()};continue;}
    const clean=redact(fields.body);
    if(piiDetected(clean)){console.log("SKIP possible PII:",u.href);continue;}
    const summary=await summarize(fields.title,clean);
    if(!summary.summary||summary.summary.length>700||hasLongVerbatim(clean,summary.summary)||piiDetected(summary.summary))continue;
    const record={title:fields.title,summary:summary.summary,category:CATEGORIES.includes(summary.category)?summary.category:categoryFor(fields.title+" "+summary.summary),
      source_published_at:fields.published_at,source_url:u.href,source_id:source.id,
      brand_hint:summary.brand??"",model_hint:summary.model??"",engine_hint:summary.engine??"",
      model_year_from:Number.isInteger(summary.model_year_from)&&summary.model_year_from>=1886&&summary.model_year_from<=2100?summary.model_year_from:null,
      model_year_to:Number.isInteger(summary.model_year_to)&&summary.model_year_to>=1886&&summary.model_year_to<=2100?summary.model_year_to:null,
      mileage_km:Number.isInteger(summary.mileage_km)&&summary.mileage_km>=0&&summary.mileage_km<=2000000?summary.mileage_km:null};
    Object.assign(record,await catalogMatch(record,brands,models,variants));
    const prior=await rest("external_forum_records?select=title,source_url&source_site=eq."+encodeURIComponent(source.source_site)+"&limit=5000");
    if(prior.some(x=>similarTitle(x.title,record.title))){console.log("SKIP near-duplicate title:",u.href);cache[u.href]={seen:true,checkedAt:new Date().toISOString()};continue;}
    delete record.brand_hint;delete record.model_hint;delete record.engine_hint;
    const result=await admin({action:"import",records:[record]});
    staged+=result.inserted??0;cache[u.href]={seen:true,checkedAt:new Date().toISOString()};
   }
  }catch(e){console.error("Source skipped:",source.source_site,String(e));}
 }
 await writeCache(cache);
 console.log("Ingestion complete. New records staged:",staged,"(all pending_review).");
}
main().catch(e=>{console.error(e);process.exit(1);});
