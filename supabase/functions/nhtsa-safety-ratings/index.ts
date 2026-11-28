import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"https://carpulse-mu.vercel.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, OPTIONS","Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=86400"};
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="GET")return new Response(JSON.stringify({error:"Method not allowed"}),{status:405,headers:cors});
 const p=new URL(req.url).searchParams,make=(p.get("make")||"").trim().slice(0,50),model=(p.get("model")||"").trim().slice(0,60),year=Number(p.get("year"));
 if(!/^[a-zA-Z0-9 .'-]{2,50}$/.test(make)||!/^[a-zA-Z0-9 .'-]{1,60}$/.test(model)||!Number.isInteger(year)||year<2011||year>new Date().getUTCFullYear()+1)return new Response(JSON.stringify({error:"Geçerli marka, model ve 2011+ model yılı gir."}),{status:400,headers:cors});
 try{
  const base="https://api.nhtsa.gov/SafetyRatings/modelyear/"+year+"/make/"+encodeURIComponent(make)+"/model/"+encodeURIComponent(model);
  const vr=await fetch(base);if(!vr.ok)throw new Error("Vehicle variants API "+vr.status);
  const vj=await vr.json(),variants=vj.Results||[];
  const ratings=await Promise.all(variants.slice(0,20).map(async(v:Record<string,unknown>)=>{
   const id=Number(v.VehicleId);if(!id)return null;
   const r=await fetch("https://api.nhtsa.gov/SafetyRatings/VehicleId/"+id);if(!r.ok)return {vehicleId:id,description:v.VehicleDescription,unavailable:true};
   const j=await r.json();return (j.Results||[]).map((x:Record<string,unknown>)=>({vehicleId:id,description:v.VehicleDescription,overall:x.OverallRating,front:x.OverallFrontCrashRating,side:x.OverallSideCrashRating,rollover:x.RolloverRating,frontDriver:x.FrontCrashDriversideRating,frontPassenger:x.FrontCrashPassengersideRating,sideDriver:x.SideBarrierRating,sidePole:x.SidePoleCrashRating,complaints:x.ComplaintsCount,recalls:x.RecallsCount,investigations:x.InvestigationsCount,modelYear:x.ModelYear,make:x.Make,model:x.Model}));
  }));
  return new Response(JSON.stringify({source:"NHTSA NCAP",sourceUrl:"https://www.nhtsa.gov/ratings",make,model,year,variants:ratings.flat().filter(Boolean),note:"Yıldız puanları yalnızca test edilmiş varyantlar için sunulur. Her donanım/motor versiyonu test edilmemiş olabilir; ABD pazarı verisidir."}),{headers:cors});
 }catch(e){return new Response(JSON.stringify({error:"Güvenlik puanları şu anda alınamadı.",detail:String(e)}),{status:502,headers:cors});}
});