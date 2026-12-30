const PRODUCTION_ORIGIN="https://carpulse-mu.vercel.app";
const json=(res,status,body)=>{res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(body));};
function allowedOrigin(req){const origin=String(req.headers.origin||"");const deployment=process.env.VERCEL_URL?"https://"+process.env.VERCEL_URL:"";const configured=process.env.APP_ORIGIN||"";return [PRODUCTION_ORIGIN,deployment,configured].filter(Boolean).includes(origin)||/^https:\/\/carpulse-git-[a-z0-9-]+\.vercel\.app$/i.test(origin);}
function validCsrf(req){const c=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("cp_csrf="))?.slice(8);const h=req.headers["x-csrf-token"];return !!c&&!!h&&c===h&&c.length>=24;}
export default async function handler(req,res){
 if(req.method!=="POST")return json(res,405,{error:"Method not allowed"});
 if(!allowedOrigin(req))return json(res,403,{error:"Origin not allowed"});
 if(!validCsrf(req))return json(res,403,{error:"CSRF validation failed"});
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY,token=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 if(!url||!key||!token)return json(res,503,{error:"Account deletion is not configured."});
 let body=req.body;if(!body||typeof body!=="object"){try{body=await new Promise((resolve,reject)=>{let s="";req.on("data",x=>s+=x);req.on("end",()=>{try{resolve(JSON.parse(s||"{}"));}catch(e){reject(e);}});req.on("error",reject);});}catch{return json(res,400,{error:"Invalid JSON"});}}
 if(!["delete","anonymize"].includes(body.published_disposition))return json(res,400,{error:"Invalid published_disposition"});
 try{
  const response=await fetch(url.replace(/\/$/,"")+"/functions/v1/account-delete",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json",Origin:String(req.headers.origin||PRODUCTION_ORIGIN)},body:JSON.stringify(body)});
  const text=await response.text();res.statusCode=response.status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");return res.end(text||"{}");
 }catch{return json(res,503,{error:"Hesap silme servisine ulaşılamadı."});}
}