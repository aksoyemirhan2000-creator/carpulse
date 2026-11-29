#!/usr/bin/env node
import process from "node:process";

const base=(process.env.SUPABASE_URL??"").replace(/\/$/,"");
const anon=process.env.SUPABASE_ANON_KEY;
const jwt=process.env.SUPABASE_ADMIN_JWT;
const endpoint=base+"/functions/v1/external-forum-admin";
if(!base||!anon||!jwt){console.error("Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_ADMIN_JWT.");process.exit(2);}
const [command,...args]=process.argv.slice(2);
function value(flag){const i=args.indexOf(flag);return i>=0?args[i+1]:undefined;}
function flags(){const out={};for(let i=0;i<args.length;i++){if(!args[i].startsWith("--"))continue;const key=args[i].slice(2),next=args[i+1];if(next&&!next.startsWith("--")){out[key]=next;i++;}else out[key]=true;}return out;}
async function call(payload){
 const r=await fetch(endpoint,{method:"POST",headers:{apikey:anon,Authorization:"Bearer "+jwt,"Content-Type":"application/json"},body:JSON.stringify(payload)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok){console.error("API error",r.status,data);process.exit(1);}
 console.log(JSON.stringify(data,null,2));return data;
}
const id=args.find(x=>!x.startsWith("--"));
switch(command){
 case "list": {const f=flags();await call({action:"list",status:f.status,match_confidence:f.confidence,category:f.category,source_site:f.site,link_status:f["link-status"],order:f.order,limit:f.limit});break;}
 case "approve": if(!id)throw new Error("approve <record-id>");else await call({action:"approve",id});break;
 case "reject": if(!id)throw new Error("reject <record-id>");else await call({action:"reject",id});break;
 case "remove": if(!id)throw new Error("remove <record-id>");else await call({action:"remove",id});break;
 case "delete": if(!id)throw new Error("delete <record-id>");else await call({action:"delete_record",id});break;
 case "edit": {const patch=value("--patch");if(!id||!patch)throw new Error('edit <record-id> --patch \'{"summary":"..."}\'');await call({action:"edit",id,patch:JSON.parse(patch)});break;}
 case "bulk-approve": {
   const f=flags(),filters={match_confidence:f["match-confidence"],category:f.category,source_site:f.site,model_id:f["model-id"]};
   const preview=await call({action:"bulk_approve",filters});
   if(f.apply===true){
     if(f.yes!==true){console.error("Kayıtlar yayınlanmadı. Dry-run sayısını kontrol edip tekrar --apply --yes kullan.");process.exit(2);}
     await call({action:"bulk_approve",filters,confirm:true});
   }
   break;
 }
 case "delete-source": if(!id)throw new Error("delete-source <source-id>");else await call({action:"delete_source",source_id:id});break;
 case "check-links": await call({action:"check_links"});break;
 case "help": default:
 console.log(`Commands:
  list [--status pending_review] [--confidence high] [--category Motor] [--site "Oto Club Türkiye"] [--link-status needs_check]
  approve <id> | reject <id> | remove <id> | delete <id>
  edit <id> --patch '{"summary":"..."}'
  bulk-approve --confidence high --category Motor             # dry-run only
  bulk-approve --confidence high --category Motor --apply --yes
  check-links
  delete-source <source-id>

Bulk approval always prints a dry-run count first. Only --apply --yes publishes.
`);
}