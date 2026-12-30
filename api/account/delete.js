const ORIGIN="https://carpulse-mu.vercel.app";
const send=(res,status,body)=>{res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(body));};
function csrf(req){const c=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("cp_csrf="))?.slice(8);return !!c&&c===req.headers["x-csrf-token"]&&c.length>=24;}
async function body(req){if(req.body&&typeof req.body==="object")return req.body;return await new Promise((resolve,reject)=>{let s="";req.on("data",x=>s+=x);req.on("end",()=>{try{resolve(JSON.parse(s||"{}"));}catch{reject(new Error("Invalid JSON"));}});req.on("error",reject);});}
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed"});
 const requestOrigin=String(req.headers.origin||"");
 const deploymentOrigin=process.env.VERCEL_URL?"https://"+process.env.VERCEL_URL:"";
 const configuredOrigin=process.env.APP_ORIGIN||"";
 if(![ORIGIN,deploymentOrigin,configuredOrigin].filter(Boolean).includes(requestOrigin))return send(res,403,{error:"Origin not allowed"});
 if(!csrf(req))return send(res,403,{error:"CSRF validation failed"});
 const base=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY,service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!base||!key||!service)return send(res,503,{error:"Account deletion is not configured."});
 const token=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");if(!token)return send(res,401,{error:"Authentication required"});
 try{
  const root=base.replace(/\/$/,"");
  const verified=await fetch(root+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token}});
  if(!verified.ok)return send(res,401,{error:"Invalid session"});
  const user=await verified.json();
  if(!user.id||!user.email_confirmed_at)return send(res,403,{error:"Email verification required"});
  const input=await body(req);
  if(!["delete","anonymize"].includes(input.published_disposition))return send(res,400,{error:"Invalid published_disposition"});
  const adminHeaders={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
  const api=async(path,options={})=>{
   const r=await fetch(root+"/rest/v1/"+path,{method:options.method||"GET",headers:{...adminHeaders,Prefer:"return=minimal"},body:options.body?JSON.stringify(options.body):undefined});
   if(!r.ok){const detail=await r.text();throw new Error("Database cleanup failed: "+r.status+" "+detail.slice(0,160));}
   return r;
  };
  const reportsResponse=await api("problem_reports?select=id,status&user_id=eq."+user.id);
  const reports=await reportsResponse.json();
  const deleteIds=input.published_disposition==="delete"?reports.map(x=>x.id):reports.filter(x=>x.status!=="published").map(x=>x.id);

  // Remove this user's own contributions and relationships first.
  await api("report_comments?user_id=eq."+user.id,{method:"DELETE"});
  await api("report_reactions?user_id=eq."+user.id,{method:"DELETE"});
  await api("solutions?user_id=eq."+user.id,{method:"DELETE"});
  await api("user_follows?or=(follower_id.eq."+user.id+",followed_id.eq."+user.id+")",{method:"DELETE"});
  await api("user_notifications?or=(user_id.eq."+user.id+",actor_id.eq."+user.id+")",{method:"DELETE"});
  await api("ai_diagnoses?user_id=eq."+user.id,{method:"DELETE"});
  await api("maintenance_reminders?user_id=eq."+user.id,{method:"DELETE"});
  await api("kelec_vehicle_snapshots?user_id=eq."+user.id,{method:"DELETE"});
  await api("kelec_provider_connections?user_id=eq."+user.id,{method:"DELETE"});
  await api("kelec_vehicles?user_id=eq."+user.id,{method:"DELETE"});
  await api("user_vehicles?user_id=eq."+user.id,{method:"DELETE"});

  if(input.published_disposition==="anonymize"){
   const published=reports.filter(x=>x.status==="published");
   const scrub=value=>String(value||"")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,"[e-posta kaldırıldı]")
    .replace(/(?:\+?90[\s-]?)?(?:0[\s-]?)?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/g,"[telefon kaldırıldı]")
    .replace(/\b\d{2}[A-Z]{1,3}\d{2,4}\b/gi,"[plaka kaldırıldı]").slice(0,5000);
   for(const report of published){
    const current=await api("problem_reports?select=id,title,description&id=eq."+report.id);
    const rows=await current.json(),row=rows[0];
    if(!row)continue;
    await api("problem_reports?id=eq."+report.id,{method:"PATCH",body:{user_id:null,author_label:"Anonim sürücü",title:scrub(row.title),description:scrub(row.description)}});
   }
  }

  // solutions.report_id is restrictive, so clear linked solutions before deleting a report.
  for(const id of deleteIds){
   await api("solutions?report_id=eq."+id,{method:"DELETE"});
   await api("problem_reports?id=eq."+id+"&user_id=eq."+user.id,{method:"DELETE"});
  }

  // The authentication identity is deleted last; a failed cleanup can be retried safely.
  const deleted=await fetch(root+"/auth/v1/admin/users/"+user.id,{method:"DELETE",headers:adminHeaders});
  if(!deleted.ok)throw new Error("Auth user deletion failed");
  res.setHeader("Set-Cookie","cp_csrf=; Path=/; Secure; SameSite=Strict; Max-Age=0");
  return send(res,200,{ok:true,retained_moderation_audit:true});
 }catch(err){
  console.error("CARPULSE account deletion failed",err?.message||"unknown");
  return send(res,503,{error:"Hesap silme tamamlanamadı. Oturumunu kapatmadan destek formundan başvur."});
 }
}