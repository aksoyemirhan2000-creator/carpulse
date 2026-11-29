import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "https://carpulse-mu.vercel.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const CATEGORIES = ["Motor","Şanzıman","Elektrik / Elektronik","Soğutma","Fren","Süspansiyon","Kaporta / İç trim","Diğer"];
const CONFIDENCE = ["high","medium","low","none"];
const piiPatterns = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /(?:\+?90|0)?\s*\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}/,
  /\b[A-Z]{2}\s?\d{2,3}\s?[A-Z]{1,3}\s?\d{2,4}\b/i,
  /\b[A-HJ-NPR-Z0-9]{17}\b/i,
];
const piiFree = (value:string) => !piiPatterns.some((p)=>p.test(value));
const sentenceCount = (value:string) => (value.match(/[.!?]+(?=\s|$)/g) ?? []).length;
const json = (body:unknown,status=200) => new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});

Deno.serve(async(req)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return json({error:"Method not allowed"},405);
  const auth=req.headers.get("Authorization")??"";
  if(!auth.startsWith("Bearer "))return json({error:"Authentication required"},401);
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const admins=(Deno.env.get("CARPULSE_ADMIN_EMAILS")??"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(!url||!anon||!service||!admins.length)return json({error:"Admin endpoint is not configured"},503);
  const authClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
  const {data:{user},error:userError}=await authClient.auth.getUser();
  if(userError||!user||!admins.includes((user.email??"").toLowerCase()))return json({error:"Admin access required"},403);
  const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  let body:any={};try{body=await req.json();}catch{return json({error:"Invalid JSON"},400);}
  const action=String(body.action??"");
  try{
    if(action==="list"){
      let q=db.from("external_forum_records").select("*").order("source_published_at",{ascending:body.order!=="desc",nullsFirst:false}).limit(Math.min(Number(body.limit)||100,500));
      if(body.status)q=q.eq("status",body.status);
      if(body.match_confidence)q=q.eq("match_confidence",body.match_confidence);
      if(body.category)q=q.eq("category",body.category);
      if(body.source_site)q=q.eq("source_site",body.source_site);
      if(body.link_status)q=q.eq("link_status",body.link_status);
      const {data,error}=await q;if(error)throw error;return json({records:data});
    }
    if(action==="import"){
      const items=Array.isArray(body.records)?body.records:[];
      if(!items.length||items.length>100)return json({error:"Provide 1–100 records"},400);
      const accepted:any[]=[];
      for(const x of items){
        const {data:source,error:sourceError}=await db.from("external_forum_sources").select("*").eq("id",x.source_id).maybeSingle();
        if(sourceError||!source||!source.fetch_enabled||source.robots_status!=="allowed"||source.terms_status!=="approved")return json({error:"Source is not legally enabled for ingestion",source_id:x.source_id},403);
        const title=String(x.title??"").trim(),summary=String(x.summary??"").trim(),sourceUrl=String(x.source_url??"").trim();
        let parsed:URL;try{parsed=new URL(sourceUrl);}catch{return json({error:"Invalid source URL"},400);}
        if(parsed.protocol!=="https:"||parsed.hostname!==new URL(source.base_url).hostname)return json({error:"Source URL must be HTTPS on the registered host"},400);
        if(title.length<4||title.length>240||summary.length<20||summary.length>700||sentenceCount(summary)>2)return json({error:"Invalid title or summary length (summary max 2 sentences)"},400);
        if(!piiFree(title+" "+summary))return json({error:"Potential personal data detected; record rejected"},400);
        if(!CATEGORIES.includes(x.category))return json({error:"Invalid category"},400);
        const confidence=CONFIDENCE.includes(x.match_confidence)?x.match_confidence:"none";
        accepted.push({source_type:"external_forum",source_id:source.id,source_site:source.source_site,source_url:sourceUrl,
          source_published_at:x.source_published_at||null,title,summary,category:x.category,
          brand_id:confidence==="none"?null:(x.brand_id||null),model_id:confidence==="none"?null:(x.model_id||null),
          engine_id:confidence==="none"?null:(x.engine_id||null),model_year_from:x.model_year_from||null,model_year_to:x.model_year_to||null,
          mileage_km:x.mileage_km||null,match_confidence:confidence,status:"pending_review",review_notes:null});
      }
      const {data,error}=await db.from("external_forum_records").upsert(accepted,{onConflict:"source_url",ignoreDuplicates:true}).select("id,source_url,status");
      if(error)throw error;return json({inserted:data?.length??0,records:data??[],note:"All imported records remain pending_review."},201);
    }
    if(["approve","reject","remove","edit","delete_record"].includes(action)){
      if(!body.id)return json({error:"Record id required"},400);
      const patch:any={};
      if(action==="approve")patch.status="published";
      if(action==="reject")patch.status="rejected";
      if(action==="remove"){patch.status="removed";patch.link_status="removed";}
      if(action==="delete_record"){const {error}=await db.from("external_forum_records").delete().eq("id",body.id);if(error)throw error;return json({deleted:true,id:body.id});}
      if(action==="edit"){
        for(const k of ["title","summary","category","brand_id","model_id","engine_id","model_year_from","model_year_to","mileage_km","match_confidence","review_notes"])if(k in (body.patch??{}))patch[k]=body.patch[k];
        if(patch.summary&&(sentenceCount(patch.summary)>2||!piiFree(patch.summary)))return json({error:"Summary fails privacy or two-sentence validation"},400);
        if(patch.category&&!CATEGORIES.includes(patch.category))return json({error:"Invalid category"},400);
        if(patch.match_confidence==="none"){patch.brand_id=null;patch.model_id=null;patch.engine_id=null;}
      }
      const {data,error}=await db.from("external_forum_records").update(patch).eq("id",body.id).select("*").single();
      if(error)throw error;return json({record:data});
    }
    if(action==="bulk_approve"){
      const filters=body.filters??{};
      if(!filters.match_confidence&&!filters.category&&!filters.source_site&&!filters.model_id)return json({error:"At least one filter is required for bulk approval"},400);
      let q=db.from("external_forum_records").select("id",{count:"exact",head:true}).eq("status","pending_review");
      if(filters.match_confidence)q=q.eq("match_confidence",filters.match_confidence);
      if(filters.category)q=q.eq("category",filters.category);
      if(filters.source_site)q=q.eq("source_site",filters.source_site);
      if(filters.model_id)q=q.eq("model_id",filters.model_id);
      const {count,error}=await q;if(error)throw error;
      if(!body.confirm)return json({dry_run:true,matched:count??0,filters,message:"No records changed. Repeat with confirm=true to publish."});
      let u=db.from("external_forum_records").update({status:"published"}).eq("status","pending_review");
      if(filters.match_confidence)u=u.eq("match_confidence",filters.match_confidence);
      if(filters.category)u=u.eq("category",filters.category);
      if(filters.source_site)u=u.eq("source_site",filters.source_site);
      if(filters.model_id)u=u.eq("model_id",filters.model_id);
      const {data,error:updateError}=await u.select("id");if(updateError)throw updateError;
      return json({published:data?.length??0,filters});
    }
    if(action==="delete_source"){
      if(!body.source_id)return json({error:"source_id required"},400);
      const {error:recordError}=await db.from("external_forum_records").delete().eq("source_id",body.source_id);
      if(recordError)throw recordError;
      const {error}=await db.from("external_forum_sources").delete().eq("id",body.source_id);
      if(error)throw error;return json({deleted:true});
    }
    if(action==="check_links"){
      const results=[];let offset=0;const batch=100;
      while(true){
        const {data,error}=await db.from("external_forum_records").select("id,source_url").in("status",["pending_review","published"]).range(offset,offset+batch-1);
        if(error)throw error;
        for(const row of data??[]){
          try{const r=await fetch(row.source_url,{method:"HEAD",redirect:"manual",signal:AbortSignal.timeout(10000)});
            const status=r.status===404||r.status===410?"needs_check":r.ok?"ok":"needs_check";
            await db.from("external_forum_records").update({link_status:status,last_link_checked_at:new Date().toISOString()}).eq("id",row.id);
            results.push({id:row.id,status,http_status:r.status});
          }catch{await db.from("external_forum_records").update({link_status:"needs_check",last_link_checked_at:new Date().toISOString()}).eq("id",row.id);results.push({id:row.id,status:"needs_check"});}
          await new Promise(r=>setTimeout(r,2500));
        }
        if(!data||data.length<batch)break;
        offset+=batch;
      }
      return json({checked:results.length,results});
    }
    return json({error:"Unknown action"},400);
  }catch(error){console.error("external-forum-admin",error);return json({error:"Operation failed"},500);}
});