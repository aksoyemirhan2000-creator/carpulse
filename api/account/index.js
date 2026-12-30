const ALLOWED_ORIGIN = "https://carpulse-mu.vercel.app";
function originAllowed(req){
 const origin=String(req.headers.origin||"");
 const deployment=process.env.VERCEL_URL?"https://"+process.env.VERCEL_URL:"";
 const configured=process.env.APP_ORIGIN||"";
 return !origin||[ALLOWED_ORIGIN,deployment,configured].filter(Boolean).includes(origin);
}
const TABLES = {
  reports: "problem_reports",
  diagnoses: "ai_diagnoses",
  garage: "user_vehicles",
  notifications: "user_notifications",
  following: "user_follows"
};
const json = (res, status, body) => { res.statusCode=status; res.setHeader("Content-Type","application/json; charset=utf-8"); res.setHeader("Cache-Control","no-store"); res.end(JSON.stringify(body)); };
function config(){const url=process.env.SUPABASE_URL;const key=process.env.SUPABASE_ANON_KEY;if(!url||!key)throw new Error("Server configuration missing: SUPABASE_URL and SUPABASE_ANON_KEY are required.");return {url:url.replace(/\/$/,""),key};}
async function api(base,key,token,path,options={}){const r=await fetch(base+path,{method:options.method||"GET",headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json",Prefer:options.prefer||"return=representation"},body:options.body?JSON.stringify(options.body):undefined});const text=await r.text();let data;try{data=text?JSON.parse(text):null;}catch{data=null;}if(!r.ok){const e=new Error("Database request failed");e.status=r.status;e.details=data;throw e;}return data;}
function uuid(v){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(v||""));}
function cookie(res){const token=require("crypto").randomBytes(24).toString("base64url");res.setHeader("Set-Cookie","cp_csrf="+token+"; Path=/; Secure; SameSite=Strict; Max-Age=3600");return token;}
function validCsrf(req){const c=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("cp_csrf="))?.slice(8);const h=req.headers["x-csrf-token"];return !!c&&!!h&&c===h&&c.length>=24;}
export default async function handler(req,res){
 if(req.method==="OPTIONS"){res.setHeader("Allow","GET, POST, OPTIONS");return res.status(204).end();}
 if(!["GET","POST"].includes(req.method))return json(res,405,{error:"Method not allowed"});
 if(!originAllowed(req))return json(res,403,{error:"Origin not allowed"});
 let cfg;try{cfg=config();}catch(e){return json(res,503,{error:e.message});}
 const token=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 if(!token||token===req.headers.authorization)return json(res,401,{error:"Authentication required"});
 let user;try{const r=await fetch(cfg.url+"/auth/v1/user",{headers:{apikey:cfg.key,Authorization:"Bearer "+token}});if(!r.ok)return json(res,401,{error:"Invalid session"});user=await r.json();if(!user?.id||!user.email_confirmed_at)return json(res,403,{error:"Email verification required"});}catch{return json(res,401,{error:"Invalid session"});}
 if(req.method==="GET"){
   cookie(res);
   const action=String(req.query?.action||"overview");
   if(action!=="overview")return json(res,400,{error:"Unsupported action"});
   try{
     const q=async(table,select,extra="")=>api(cfg.url,cfg.key,token,"/rest/v1/"+table+"?select="+encodeURIComponent(select)+"&user_id=eq."+user.id+"&order=created_at.desc&limit=100"+extra);
     const [reports,diagnoses,garage,notifications,following,reminders]=await Promise.all([
       q("problem_reports","id,title,description,category,status,created_at,vehicle_id"),
       q("ai_diagnoses","id,symptoms,result,status,created_at,vehicle_variant_id"),
       q("user_vehicles","id,nickname,current_mileage_km,is_primary,created_at,vehicle_variant_id"),
       q("user_notifications","id,message,kind,is_read,created_at"),
       api(cfg.url,cfg.key,token,"/rest/v1/user_follows?select=followed_id,created_at&follower_id=eq."+user.id+"&order=created_at.desc&limit=100"),
       api(cfg.url,cfg.key,token,"/rest/v1/maintenance_reminders?select=id,kind,title,due_date,due_mileage_km,completed_at,created_at&user_id=eq."+user.id+"&order=created_at.desc&limit=100")
     ]);
     const status=r=>String(r.status||"").toLowerCase();
     const profile=user.user_metadata||{};
     return json(res,200,{authenticated:true,profile:{display_name:profile.display_name||"",bio:profile.bio||"",email_notifications:profile.email_notifications!==false},stats:{total:reports.length,pending:reports.filter(r=>["pending","pending_review","submitted"].includes(status(r))).length,published:reports.filter(r=>status(r)==="published").length,rejected:reports.filter(r=>status(r)==="rejected").length,garage:garage.length},reports:reports.map(r=>({id:r.id,title:r.title,description:r.description,category:r.category,status:r.status,created_at:r.created_at,editable:["pending","pending_review","published"].includes(status(r))})),diagnoses:diagnoses.map(d=>({id:d.id,symptoms_excerpt:String(d.symptoms||"").slice(0,180),result_summary:d.result?.summary||"",status:d.status,created_at:d.created_at})),garage:garage.map(v=>({id:v.id,nickname:v.nickname,current_mileage_km:v.current_mileage_km,created_at:v.created_at})),notifications:notifications.map(n=>({id:n.id,message:n.message,kind:n.kind,is_read:n.is_read,created_at:n.created_at})),following:following.map(x=>({id:x.followed_id,display_name:"Takip edilen kullanıcı"})),reminders});
   }catch(e){return json(res,503,{error:"Hesap verileri şu anda yüklenemiyor. Veritabanı şemasını ve RLS politikalarını kontrol edin."});}
 }
 if(!validCsrf(req))return json(res,403,{error:"CSRF validation failed"});
 let body={};try{body=typeof req.body==="object"&&req.body?req.body:JSON.parse(await new Promise((resolve,reject)=>{let s="";req.on("data",c=>s+=c);req.on("end",()=>resolve(s));req.on("error",reject);}));}catch{return json(res,400,{error:"Invalid JSON"});}
 const action=String(body.action||"");
 try{
  if(action==="delete_item"){
    const {kind,id}=body;if(!uuid(id))return json(res,400,{error:"Invalid record id"});
    const table=kind==="report"?"problem_reports":kind==="diagnosis"?"ai_diagnoses":kind==="vehicle"?"user_vehicles":null;
    if(!table)return json(res,400,{error:"Unsupported record type"});
    const result=await api(cfg.url,cfg.key,token,"/rest/v1/"+table+"?id=eq."+id+"&user_id=eq."+user.id,{method:"DELETE"});
    return json(res,200,{ok:true});
  }
  if(action==="profile"){
    const name=String(body.display_name||"").trim(),bio=String(body.bio||"").trim();
    if(name.length>60||bio.length>500)return json(res,400,{error:"Profile field too long"});
    const r=await fetch(cfg.url+"/auth/v1/user",{method:"PUT",headers:{apikey:cfg.key,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({data:{...user.user_metadata,display_name:name,bio,email_notifications:body.email_notifications!==false}})});
    if(!r.ok)return json(res,400,{error:"Profile could not be updated"});return json(res,200,{ok:true});
  }
  if(action==="reminder_create"){
    const kind=String(body.kind||"");
    const title=String(body.title||"").trim();
    const dueDate=body.due_date?String(body.due_date):null;
    const dueKm=body.due_mileage_km===""||body.due_mileage_km==null?null:Number(body.due_mileage_km);
    if(!["oil","inspection","insurance","casco","other"].includes(kind)||!title||title.length>120||(!dueDate&&dueKm===null)||(dueKm!==null&&(!Number.isInteger(dueKm)||dueKm<0||dueKm>2000000))||(dueDate&&!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)))return json(res,400,{error:"Invalid reminder data"});
    const created=await api(cfg.url,cfg.key,token,"/rest/v1/maintenance_reminders",{method:"POST",body:{user_id:user.id,kind,title,due_date:dueDate,due_mileage_km:dueKm}});
    return json(res,201,{ok:true,reminder:created?.[0]||null});
  }
  if(action==="notification_read"){
    const id=String(body.id||"");
    if(!uuid(id))return json(res,400,{error:"Invalid notification id"});
    await api(cfg.url,cfg.key,token,"/rest/v1/user_notifications?id=eq."+id+"&user_id=eq."+user.id,{method:"PATCH",body:{is_read:true}});
    return json(res,200,{ok:true});
  }
  if(action==="edit_report"){
    const id=String(body.id||""),title=String(body.title||"").trim(),description=String(body.description||"").trim();
    if(!uuid(id)||title.length<4||title.length>160||description.length<10||description.length>5000)return json(res,400,{error:"Invalid report data"});
    await api(cfg.url,cfg.key,token,"/rest/v1/problem_reports?id=eq."+id+"&user_id=eq."+user.id+"&status=in.(pending,pending_review,published)",{method:"PATCH",body:{title,description}});
    return json(res,200,{ok:true});
  }
  return json(res,400,{error:"Unsupported action"});
 }catch(e){return json(res,e.status||400,{error:"İşlem tamamlanamadı."});}
}
