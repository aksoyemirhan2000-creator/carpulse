const ORIGIN="https://carpulse-mu.vercel.app";
const send=(res,status,body)=>{res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(body));};
function csrf(req){const c=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("cp_csrf="))?.slice(8);return !!c&&c===req.headers["x-csrf-token"]&&c.length>=24;}
async function body(req){if(req.body&&typeof req.body==="object")return req.body;return await new Promise((resolve,reject)=>{let s="";req.on("data",x=>s+=x);req.on("end",()=>{try{resolve(JSON.parse(s||"{}"));}catch{reject(new Error("Invalid JSON"));}});req.on("error",reject);});}
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed"});
 if(req.headers.origin!==ORIGIN)return send(res,403,{error:"Origin not allowed"});
 if(!csrf(req))return send(res,403,{error:"CSRF validation failed"});
 const base=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY,service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!base||!key||!service)return send(res,503,{error:"Server configuration missing: SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are required."});
 const token=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");if(!token)return send(res,401,{error:"Authentication required"});
 try{
  const root=base.replace(/\/$/,"");const verified=await fetch(root+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token}});
  if(!verified.ok)return send(res,401,{error:"Invalid session"});const user=await verified.json();if(!user.id||!user.email_confirmed_at)return send(res,403,{error:"Email verification required"});
  const input=await body(req);if(!["delete","anonymize"].includes(input.published_disposition))return send(res,400,{error:"Invalid published_disposition"});
  const adminHeaders={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
  const reports=await fetch(root+"/rest/v1/problem_reports?user_id=eq."+user.id,{headers:adminHeaders});
  if(!reports.ok)return send(res,503,{error:"Account data could not be prepared"});
  if(input.published_disposition==="delete"){
    const del=await fetch(root+"/rest/v1/problem_reports?user_id=eq."+user.id,{method:"DELETE",headers:{...adminHeaders,Prefer:"return=minimal"}});
    if(!del.ok)return send(res,503,{error:"Published reports could not be deleted"});
  }else{
    const published=await fetch(root+"/rest/v1/problem_reports?user_id=eq."+user.id+"&status=eq.published&select=id,title,description",{headers:adminHeaders});
    if(!published.ok)return send(res,503,{error:"Published reports could not be loaded for anonymization"});
    const rows=await published.json();
    const scrub=value=>String(value||"").replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/gi,"[e-posta kaldırıldı]").replace(/(?:\\+?90[\\s-]?)?(?:0[\\s-]?)?5\\d{2}[\\s-]?\\d{3}[\\s-]?\\d{2}[\\s-]?\\d{2}/g,"[telefon kaldırıldı]").replace(/\\b\\d{2}[A-Z]{1,3}\\d{2,4}\\b/gi,"[plaka kaldırıldı]").slice(0,5000);
    for(const row of rows){
      const safe=await fetch(root+"/rest/v1/problem_reports?id=eq."+row.id,{method:"PATCH",headers:{...adminHeaders,Prefer:"return=minimal"},body:JSON.stringify({user_id:null,author_label:"Anonim sürücü",title:scrub(row.title),description:scrub(row.description)})});
      if(!safe.ok)return send(res,503,{error:"A published report could not be anonymized"});
    }
    const remove=await fetch(root+"/rest/v1/problem_reports?user_id=eq."+user.id,{method:"DELETE",headers:{...adminHeaders,Prefer:"return=minimal"}});
    if(!remove.ok)return send(res,503,{error:"Unpublished reports could not be removed"});
  }
  const deleted=await fetch(root+"/auth/v1/admin/users/"+user.id,{method:"DELETE",headers:adminHeaders});
  if(!deleted.ok)return send(res,503,{error:"Account deletion did not complete; contact support before retrying"});
  res.setHeader("Set-Cookie","cp_csrf=; Path=/; Secure; SameSite=Strict; Max-Age=0");
  return send(res,200,{ok:true});
 }catch{return send(res,400,{error:"Account deletion could not be completed"});}
}