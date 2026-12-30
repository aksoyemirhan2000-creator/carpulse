const json=(res,status,body)=>{res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(body));};
export default async function handler(req,res){
 if(req.method!=="GET")return json(res,405,{error:"Method not allowed"});
 const origin=String(req.headers.origin||"");
 const deployment=process.env.VERCEL_URL?"https://"+process.env.VERCEL_URL:"";
 const configured=process.env.APP_ORIGIN||"";
 if(origin&&![ "https://carpulse-mu.vercel.app",deployment,configured].filter(Boolean).includes(origin))return json(res,403,{error:"Origin not allowed"});
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY,token=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 if(!url||!key)return json(res,503,{error:"Export service is not configured."});
 if(!token)return json(res,401,{error:"Authentication required"});
 try{
  const base=url.replace(/\/$/,"");
  const auth=await fetch(base+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token}});
  if(!auth.ok)return json(res,401,{error:"Invalid session"});
  const user=await auth.json();
  if(!user.id||!user.email_confirmed_at)return json(res,403,{error:"Email verification required"});
  const get=async(table,select,column="user_id")=>{
   const q=new URLSearchParams({select,order:"created_at.desc"});
   q.set(column,"eq."+user.id);
   const r=await fetch(base+"/rest/v1/"+table+"?"+q.toString(),{headers:{apikey:key,Authorization:"Bearer "+token}});
   if(!r.ok)throw new Error("Export query failed: "+table);
   return r.json();
  };
  const [reports,comments,reactions,solutions,garage,diagnoses,notifications,following,followers,reminders,connectedVehicles,snapshots,connections]=await Promise.all([
   get("problem_reports","id,title,description,category,status,mileage_km,created_at,vehicle_id"),
   get("report_comments","id,report_id,body,created_at"),
   get("report_reactions","id,report_id,reaction,created_at"),
   get("solutions","id,report_id,description,repair_cost,currency,status,created_at"),
   get("user_vehicles","id,vehicle_variant_id,nickname,current_mileage_km,purchased_at,notes,is_primary,created_at"),
   get("ai_diagnoses","id,vehicle_variant_id,symptoms,context,result,status,created_at"),
   get("user_notifications","id,kind,message,is_read,created_at"),
   get("user_follows","followed_id,created_at","follower_id"),
   get("user_follows","follower_id,created_at","followed_id"),
   get("maintenance_reminders","id,user_vehicle_id,kind,title,due_date,due_mileage_km,completed_at,created_at"),
   get("kelec_vehicles","id,provider,provider_vehicle_id,make,model,model_year,nickname,vin_last4,created_at,updated_at"),
   get("kelec_vehicle_snapshots","id,vehicle_id,battery_percent,range_km,charging,odometer_km,source,observed_at,created_at"),
   get("kelec_provider_connections","id,provider,status,consent_reference,granted_scopes,connected_at,last_synced_at,created_at,updated_at")
  ]);
  const data={
   exported_at:new Date().toISOString(),
   account:{id:user.id,email:user.email,created_at:user.created_at,display_name:user.user_metadata?.display_name||"",bio:user.user_metadata?.bio||"",email_notifications:user.user_metadata?.email_notifications!==false},
   reports,comments,reactions,solutions,garage,ai_diagnoses:diagnoses,notifications,following,followers,maintenance_reminders:reminders,
   connected_vehicles:connectedVehicles,vehicle_snapshots:snapshots,provider_connections:connections,
   export_note:"Provider credentials and moderation audit records are intentionally excluded from this user-facing export."
  };
  if(req.query.format==="csv"){
   const quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
   const rows=[["id","title","description","category","status","mileage_km","created_at"],...reports.map(x=>[x.id,x.title,x.description,x.category,x.status,x.mileage_km,x.created_at])];
   const csv="\uFEFF"+rows.map(row=>row.map(quote).join(",")).join("\r\n");
   res.setHeader("Content-Type","text/csv; charset=utf-8");res.setHeader("Content-Disposition",'attachment; filename="carpulse-bildirimlerim.csv"');res.setHeader("Cache-Control","no-store");return res.end(csv);
  }
  if(req.query.format!=="json")return json(res,400,{error:"format must be json or csv"});
  res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Content-Disposition",'attachment; filename="carpulse-verilerim.json"');res.setHeader("Cache-Control","no-store");return res.end(JSON.stringify(data,null,2));
 }catch(err){console.error("CARPULSE account export failed",err?.message||"unknown");return json(res,503,{error:"Veri dışa aktarılamadı. Lütfen daha sonra tekrar deneyin."});}
}