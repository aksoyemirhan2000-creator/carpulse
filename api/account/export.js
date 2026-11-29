const json=(res,status,body)=>{res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(body));};
export default async function handler(req,res){
 if(req.method!=="GET")return json(res,405,{error:"Method not allowed"});
 if(req.headers.origin&&req.headers.origin!=="https://carpulse-mu.vercel.app")return json(res,403,{error:"Origin not allowed"});
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY,token=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 if(!url||!key)return json(res,503,{error:"Server configuration missing: SUPABASE_URL and SUPABASE_ANON_KEY are required."});
 if(!token)return json(res,401,{error:"Authentication required"});
 try{
  const base=url.replace(/\/$/,"");const auth=await fetch(base+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token}});
  if(!auth.ok)return json(res,401,{error:"Invalid session"});const user=await auth.json();if(!user.id||!user.email_confirmed_at)return json(res,403,{error:"Email verification required"});
  const get=async(table,select)=>{const r=await fetch(base+"/rest/v1/"+table+"?select="+encodeURIComponent(select)+"&user_id=eq."+user.id+"&order=created_at.desc",{headers:{apikey:key,Authorization:"Bearer "+token}});if(!r.ok)throw new Error("Export query failed");return r.json();};
  const [reports,garage,diagnoses,notifications]=await Promise.all([get("problem_reports","id,title,description,category,status,mileage_km,created_at,vehicle_id"),get("user_vehicles","id,vehicle_variant_id,nickname,current_mileage_km,purchased_at,notes,is_primary,created_at"),get("ai_diagnoses","id,vehicle_variant_id,symptoms,context,result,status,created_at"),get("user_notifications","id,kind,message,is_read,created_at")]);
  const data={exported_at:new Date().toISOString(),account:{id:user.id,created_at:user.created_at,display_name:user.user_metadata?.display_name||""},reports,garage,ai_diagnoses:diagnoses,notifications};
  if(req.query.format==="csv"){
   const quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
   const rows=[["id","title","description","category","status","mileage_km","created_at"],...reports.map(x=>[x.id,x.title,x.description,x.category,x.status,x.mileage_km,x.created_at])];
   const csv="\uFEFF"+rows.map(row=>row.map(quote).join(",")).join("\r\n");
   res.setHeader("Content-Type","text/csv; charset=utf-8");res.setHeader("Content-Disposition",'attachment; filename="carpulse-bildirimlerim.csv"');res.setHeader("Cache-Control","no-store");return res.end(csv);
  }
  if(req.query.format!=="json")return json(res,400,{error:"format must be json or csv"});
  res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Content-Disposition",'attachment; filename="carpulse-verilerim.json"');res.setHeader("Cache-Control","no-store");return res.end(JSON.stringify(data,null,2));
 }catch{return json(res,503,{error:"Veri dışa aktarılamadı; veritabanı şemasını ve RLS politikalarını kontrol edin."});}
}