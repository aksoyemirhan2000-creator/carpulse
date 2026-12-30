import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const productionOrigin="https://carpulse-mu.vercel.app";
const allowedOrigin=(origin:string)=>origin===(Deno.env.get("APP_ORIGIN")??productionOrigin)||/^https:\/\/carpulse-git-[a-z0-9-]+\.vercel\.app$/i.test(origin);
const corsFor=(origin:string)=>({"Access-Control-Allow-Origin":allowedOrigin(origin)?origin:productionOrigin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"});
Deno.serve(async(req)=>{
 const cors=corsFor(req.headers.get("Origin")??"");
 const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 if(!allowedOrigin(req.headers.get("Origin")??""))return json({error:"Origin not allowed"},403);
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return json({error:"Authentication required"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY");
 const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??(()=>{try{return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}").default??null}catch{return null}})();
 if(!url||!anon||!service)return json({error:"Account deletion is not configured."},503);
 let input:Record<string,unknown>;try{input=await req.json()}catch{return json({error:"Invalid JSON"},400)}
 const disposition=String(input.published_disposition??"");
 if(!["delete","anonymize"].includes(disposition))return json({error:"Invalid published_disposition"},400);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
 const {data:{user},error:userError}=await userClient.auth.getUser();
 if(userError||!user?.id||!user.email_confirmed_at)return json({error:"Invalid or unverified session"},401);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const {data:reports,error:reportsError}=await admin.from("problem_reports").select("id,status,title,description").eq("user_id",user.id);
  if(reportsError)throw reportsError;
  const rows=reports??[];
  const deleteIds=disposition==="delete"?rows.map(x=>x.id):rows.filter(x=>x.status!=="published").map(x=>x.id);

  const tasks=[
   admin.from("report_comments").delete().eq("user_id",user.id),
   admin.from("report_reactions").delete().eq("user_id",user.id),
   admin.from("solutions").delete().eq("user_id",user.id),
   admin.from("user_follows").delete().or("follower_id.eq."+user.id+",followed_id.eq."+user.id),
   admin.from("user_notifications").delete().or("user_id.eq."+user.id+",actor_id.eq."+user.id),
   admin.from("ai_diagnoses").delete().eq("user_id",user.id),
   admin.from("maintenance_reminders").delete().eq("user_id",user.id),
   admin.from("kelec_vehicle_snapshots").delete().eq("user_id",user.id),
   admin.from("kelec_provider_connections").delete().eq("user_id",user.id),
   admin.from("kelec_vehicles").delete().eq("user_id",user.id),
   admin.from("user_vehicles").delete().eq("user_id",user.id),
  ];
  const results=await Promise.all(tasks);
  const failed=results.find(x=>x.error);if(failed?.error)throw failed.error;

  if(disposition==="anonymize"){
   const published=rows.filter(x=>x.status==="published");
   const scrub=(value:string)=>String(value??"")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,"[e-posta kaldırıldı]")
    .replace(/(?:\+?90[\s-]?)?(?:0[\s-]?)?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/g,"[telefon kaldırıldı]")
    .replace(/\b[A-HJ-NPR-Z0-9]{17}\b/gi,"[VIN kaldırıldı]")
    .replace(/\b\d{11}\b/g,"[kimlik numarası kaldırıldı]")
    .replace(/\b\d{2}[A-Z]{1,3}\d{2,4}\b/gi,"[plaka kaldırıldı]").slice(0,5000);
   for(const row of published){
    const {error}=await admin.from("problem_reports").update({user_id:null,author_label:"Anonim sürücü",title:scrub(row.title),description:scrub(row.description)}).eq("id",row.id).eq("user_id",user.id);
    if(error)throw error;
   }
  }

  // The solutions.report_id FK is restrictive; delete dependent solutions before deleting their report.
  for(const id of deleteIds){
   const {error:solutionError}=await admin.from("solutions").delete().eq("report_id",id);
   if(solutionError)throw solutionError;
   const {error:reportError}=await admin.from("problem_reports").delete().eq("id",id).eq("user_id",user.id);
   if(reportError)throw reportError;
  }

  const {error:authDeleteError}=await admin.auth.admin.deleteUser(user.id);
  if(authDeleteError)throw authDeleteError;
  return json({ok:true,retained_moderation_audit:true});
 }catch(error){
  console.error("CARPULSE account deletion failed",error instanceof Error?error.message:"unknown");
  return json({error:"Hesap silme tamamlanamadı. Verilerinin bir kısmı silinmiş olabilir; tekrar deneyebilir veya iletişim formundan başvurabilirsin."},503);
 }
});
