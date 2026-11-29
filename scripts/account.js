(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const client = window.carpulseAccountClient = window.supabase.createClient("https://flzwunfqbxjpovenufsw.supabase.co", "sb_publishable_zHd85e86rKD7I2Kj0L9EaQ_6o0PtIpy");
  const csrf = () => document.cookie.split("; ").find(x => x.startsWith("cp_csrf="))?.slice(8) || "";
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const msg = v => { if ($("#accountMessage")) $("#accountMessage").textContent = v; };
  let reports = [];
  async function token(){const {data:{session}}=await client.auth.getSession();if(!session?.access_token)throw new Error("Oturum bulunamadı. Yeniden giriş yap.");return session.access_token;}
  async function request(action,body,method="POST"){
    const access=await token();
    const r=await fetch("/api/account"+(method==="GET"?"?action="+encodeURIComponent(action):""),{method,credentials:"same-origin",headers:{Accept:"application/json",Authorization:"Bearer "+access,...(method==="POST"?{"Content-Type":"application/json","X-CSRF-Token":csrf()}: {})},...(method==="POST"?{body:JSON.stringify({action,...(body||{})})}:{})});
    const data=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(data.error||"İstek tamamlanamadı.");
    return data;
  }
  function render(node,items,fn,empty){if(!node)return;node.innerHTML=items?.length?items.map(fn).join(""):'<div class="account-empty">'+esc(empty)+'</div>';}
  function reportRows(rows){
    render($("#myReports"),rows,r=>'<article class="account-alert"><strong>'+esc(r.title)+'</strong><p>'+esc(r.status)+' · '+esc(r.created_at||"")+'</p><p>'+esc(r.description||"")+'</p>'+(r.editable?'<button class="btn" data-edit-report="'+esc(r.id)+'">Düzenle</button> ':"")+'<button class="btn" data-delete-report="'+esc(r.id)+'">Sil</button></article>',"Henüz bildirim paylaşmadın. İlk sürücü deneyimini ekleyebilirsin.");
  }
  function filterReports(){
    const q=$("#reportSearch")?.value.toLocaleLowerCase("tr-TR")||"",st=$("#reportStatus")?.value||"",from=$("#reportFrom")?.value||"",to=$("#reportTo")?.value||"";
    reportRows(reports.filter(r=>(!q||(r.title+" "+(r.description||"")).toLocaleLowerCase("tr-TR").includes(q))&&(!st||r.status===st)&&(!from||r.created_at>=from)&&(!to||r.created_at.slice(0,10)<=to)));
  }
  async function load(){
    const gate=$("#accountAuthState"),workspace=$("#accountWorkspace");
    try{
      const d=await request("overview",null,"GET");
      if(!d.authenticated){gate.innerHTML='Hesap alanını kullanmak için giriş yapmalısın. <a href="/#account">Giriş yap / Kayıt ol</a>';return;}
      gate.textContent="Oturum açık.";workspace.hidden=false;
      $("#statTotal").textContent=d.stats.total;$("#statPending").textContent=d.stats.pending;$("#statPublished").textContent=d.stats.published;$("#statGarage").textContent=d.stats.garage;$("#statRejected").textContent="Reddedilen: "+d.stats.rejected;
      reports=d.reports||[];reportRows(reports);
      render($("#myDiagnoses"),d.diagnoses,x=>'<article class="account-alert"><strong>'+esc(x.status)+'</strong><p>'+esc(x.symptoms_excerpt)+' · '+esc(x.created_at)+'</p><p>'+esc(x.result_summary)+'</p><button class="btn" data-delete-diagnosis="'+esc(x.id)+'">Geçmişten sil</button></article>',"Henüz AI analiz geçmişin yok.");
      render($("#myGarage"),d.garage,x=>'<article class="account-alert"><strong>'+esc(x.nickname||"Araç")+'</strong><p>Güncel kilometre: '+esc(x.current_mileage_km??"Belirtilmedi")+'</p><button class="btn" data-delete-vehicle="'+esc(x.id)+'">Garajdan kaldır</button></article>',"Garajına henüz araç eklemedin.");
      render($("#myNotifications"),d.notifications,x=>'<article class="account-alert"><p>'+esc(x.message)+'</p><small>'+esc(x.created_at)+'</small></article>',"Henüz bildirimin yok.");
      render($("#myFollowing"),d.following,x=>'<article class="account-alert">'+esc(x.display_name)+'</article>',"Henüz kimseyi takip etmiyorsun.");
      render($("#reminderList"),d.reminders,x=>'<article class="account-alert">'+esc(x.title)+' · '+esc(x.due_date||"")+' · '+esc(x.due_mileage_km??"")+' km</article>',"Henüz bakım hatırlatıcın yok.");
      if(d.profile){$("#profileForm").elements.display_name.value=d.profile.display_name||"";$("#profileForm").elements.bio.value=d.profile.bio||"";$("#profileForm").elements.email_notifications.value=String(d.profile.email_notifications!==false);}
    }catch(e){gate.textContent=e.message+' ';const a=document.createElement("a");a.href="/#account";a.textContent="Giriş yap";gate.append(a);}
  }
  document.querySelectorAll("[data-account-tab]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-account-tab]").forEach(x=>x.setAttribute("aria-selected",String(x===b)));document.querySelectorAll("[data-account-pane]").forEach(x=>x.hidden=x.dataset.accountPane!==b.dataset.accountTab);}));
  ["reportSearch","reportStatus","reportFrom","reportTo"].forEach(id=>$("#"+id)?.addEventListener("input",filterReports));
  $("#profileForm")?.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await request("profile",{display_name:f.get("display_name"),bio:f.get("bio"),email_notifications:f.get("email_notifications")==="true"});msg("Profil güncellendi.");}catch(x){msg(x.message);}});
  $("#reminderForm")?.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await request("reminder_create",Object.fromEntries(f));msg("Bakım hatırlatıcısı eklendi.");e.currentTarget.reset();await load();}catch(x){msg(x.message);}});
  async function download(format){const access=await token();const r=await fetch("/api/account/export?format="+format,{headers:{Authorization:"Bearer "+access}});if(!r.ok)throw new Error("Veri dışa aktarılamadı.");const blob=await r.blob(),a=document.createElement("a"),u=URL.createObjectURL(blob);a.href=u;a.download=format==="csv"?"carpulse-bildirimlerim.csv":"carpulse-verilerim.json";a.click();URL.revokeObjectURL(u);}
  $("#exportJson")?.addEventListener("click",()=>download("json").catch(e=>msg(e.message)));
  $("#exportCsv")?.addEventListener("click",()=>download("csv").catch(e=>msg(e.message)));
  $("#deleteAccount")?.addEventListener("click",async()=>{const disposition=document.querySelector('input[name="publishedDisposition"]:checked')?.value;if(!confirm("Hesabın ve kişisel verilerin silinecek. Bu işlem geri alınamaz."))return;try{const access=await token();const r=await fetch("/api/account/delete",{method:"POST",credentials:"same-origin",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json","X-CSRF-Token":csrf()},body:JSON.stringify({published_disposition:disposition})});if(!r.ok)throw new Error((await r.json()).error||"Silme işlemi başarısız.");await client.auth.signOut();location.assign("/");}catch(e){msg(e.message);}});
  document.addEventListener("click",async e=>{
    const edit=e.target.closest("[data-edit-report]");
    if(edit){const r=reports.find(x=>x.id===edit.dataset.editReport);if(!r)return;const title=prompt("Bildirim başlığı",r.title);if(title===null)return;const description=prompt("Bildirim açıklaması",r.description||"");if(description===null)return;try{await request("edit_report",{id:r.id,title,description});msg("Bildirim güncellendi.");await load();}catch(x){msg(x.message);}return;}
    const b=e.target.closest("[data-delete-report],[data-delete-diagnosis],[data-delete-vehicle]");if(!b)return;
    const kind=b.hasAttribute("data-delete-report")?"report":b.hasAttribute("data-delete-diagnosis")?"diagnosis":"vehicle";const id=b.dataset.deleteReport||b.dataset.deleteDiagnosis||b.dataset.deleteVehicle;
    if(!confirm("Bu kaydı silmek istediğine emin misin?"))return;
    try{await request("delete_item",{kind,id});msg("Kayıt silindi.");await load();}catch(x){msg(x.message);}
  });
  load();
})();