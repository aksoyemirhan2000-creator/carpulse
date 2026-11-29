(() => {
  const $ = (selector) => document.querySelector(selector);
  const client = window.carpulseAccountClient = window.supabase.createClient("https://flzwunfqbxjpovenufsw.supabase.co", "sb_publishable_zHd85e86rKD7I2Kj0L9EaQ_6o0PtIpy");
  const message = (text) => { const node=$("#accountMessage"); if(node) node.textContent=text; };
  const request = async (action, options={}) => {
    const { data: { session } } = await client.auth.getSession();
    if (!session?.access_token) throw new Error("Oturum bulunamadı. Yeniden giriş yap.");
    const response=await fetch("/api/account",{
      method:options.method||"GET",
      credentials:"same-origin",
      headers:{"Accept":"application/json","Authorization":"Bearer "+session.access_token,...(options.body?{"Content-Type":"application/json","X-CSRF-Token":csrfToken()}:{} )},
      ...(options.body?{body:JSON.stringify({action,...options.body})}:{})
    });
    const payload=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(payload.error||"İstek tamamlanamadı.");
    return payload;
  };
  const csrfToken=()=>document.cookie.split("; ").find(x=>x.startsWith("cp_csrf="))?.split("=").slice(1).join("=")||"";
  const esc=(value)=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const empty=(node,text)=>{if(node)node.innerHTML='<div class="account-empty">'+esc(text)+'</div>';};
  const renderList=(node,items,render,emptyText)=>{
    if(!node)return;
    if(!Array.isArray(items)||!items.length){empty(node,emptyText);return;}
    node.innerHTML=items.map(render).join("");
  };
  async function load(){
    const state=$("#accountAuthState"),workspace=$("#accountWorkspace");
    try{
      const data=await request("overview");
      if(!data.authenticated){state.innerHTML='Hesap alanını kullanmak için giriş yapmalısın. <a href="/#auth">Giriş yap / Kayıt ol</a>';return;}
      state.textContent="Oturum açık.";
      workspace.hidden=false;
      $("#statTotal").textContent=data.stats?.total??0;
      $("#statPending").textContent=data.stats?.pending??0;
      $("#statPublished").textContent=data.stats?.published??0;
      $("#statGarage").textContent=data.stats?.garage??0;
      $("#statRejected").textContent="Reddedilen: "+(data.stats?.rejected??0);
      renderList($("#myReports"),data.reports,r=>'<article class="account-alert"><strong>'+esc(r.title)+'</strong><p>'+esc(r.vehicle_label||"Araç belirtilmemiş")+' · '+esc(r.status_label||r.status)+' · '+esc(r.created_at||"")+'</p>'+(r.rejection_reason?'<p>'+esc(r.rejection_reason)+'</p>':"")+'<div class="account-actions">'+(r.editable?'<button class="btn" data-edit-report="'+esc(r.id)+'">Düzenle</button>':"")+'<button class="btn" data-delete-report="'+esc(r.id)+'">Sil</button></div></article>',"Henüz bildirim paylaşmadın. İlk sürücü deneyimini ekleyebilirsin.");
      renderList($("#myDiagnoses"),data.diagnoses,d=>'<article class="account-alert"><strong>'+esc(d.vehicle_label||"Araç belirtilmemiş")+'</strong><p>'+esc(d.symptoms_excerpt||"")+' · '+esc(d.created_at||"")+'</p><p>'+esc(d.result_summary||"Analiz özeti bulunmuyor.")+'</p><button class="btn" data-delete-diagnosis="'+esc(d.id)+'">Geçmişten sil</button></article>',"Henüz AI analiz geçmişin yok.");
      renderList($("#myGarage"),data.garage,v=>'<article class="account-alert"><strong>'+esc(v.vehicle_label||v.nickname||"Araç")+'</strong><p>Güncel kilometre: '+esc(v.current_mileage_km??"Belirtilmedi")+'</p><button class="btn" data-delete-vehicle="'+esc(v.id)+'">Garajdan kaldır</button></article>',"Garajına henüz araç eklemedin. Araç sayfasından garajına ekleyebilirsin.");
      renderList($("#myNotifications"),data.notifications,n=>'<article class="account-alert"><p>'+esc(n.message)+'</p><small>'+esc(n.created_at||"")+'</small></article>',"Okunmamış veya yeni bildirimin yok.");
      renderList($("#myFollowing"),data.following,u=>'<article class="account-alert">'+esc(u.display_name||"Kullanıcı")+'</article>',"Henüz kimseyi takip etmiyorsun.");
      if(data.profile){$("#profileForm").elements.display_name.value=data.profile.display_name||"";$("#profileForm").elements.bio.value=data.profile.bio||"";$("#profileForm").elements.email_notifications.value=String(data.profile.email_notifications!==false);}
    }catch(error){state.textContent=error.message; if(/giriş|oturum|auth/i.test(error.message))state.innerHTML=esc(error.message)+' <a href="/#auth">Giriş yap</a>';}
  }
  document.querySelectorAll("[data-account-tab]").forEach(button=>button.addEventListener("click",()=>{
    document.querySelectorAll("[data-account-tab]").forEach(x=>x.setAttribute("aria-selected",String(x===button)));
    document.querySelectorAll("[data-account-pane]").forEach(x=>x.hidden=x.dataset.accountPane!==button.dataset.accountTab);
  }));
  $("#profileForm")?.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await request("profile",{method:"POST",body:{display_name:f.get("display_name"),bio:f.get("bio"),email_notifications:f.get("email_notifications")==="true"}});message("Profil güncellendi.");}catch(err){message(err.message);}});
  $("#reminderForm")?.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await request("reminder_create",{method:"POST",body:Object.fromEntries(f)});message("Bakım hatırlatıcısı eklendi.");e.currentTarget.reset();}catch(err){message(err.message);}});
  $("#exportJson")?.addEventListener("click",()=>location.assign("/api/account/export?format=json"));
  $("#exportCsv")?.addEventListener("click",()=>location.assign("/api/account/export?format=csv"));
  $("#deleteAccount")?.addEventListener("click",async()=>{
    const disposition=document.querySelector('input[name="publishedDisposition"]:checked')?.value;
    if(!confirm("Hesabın ve kişisel verilerin silinecek. Bu işlem geri alınamaz. Devam edilsin mi?"))return;
    try{const {data:{session}}=await client.auth.getSession();if(!session?.access_token)throw new Error("Oturum bulunamadı.");await fetch("/api/account/delete",{method:"POST",credentials:"same-origin",headers:{"Authorization":"Bearer "+session.access_token,"Content-Type":"application/json","X-CSRF-Token":csrfToken()},body:JSON.stringify({published_disposition:disposition})}).then(async r=>{if(!r.ok)throw new Error((await r.json()).error||"Silme işlemi başarısız.");});message("Hesap silme talebi tamamlandı. Oturum kapatılıyor.");location.assign("/");}catch(err){message(err.message);}
  });
  document.addEventListener("click",async e=>{
    const button=e.target.closest("[data-delete-report],[data-delete-diagnosis],[data-delete-vehicle]");
    if(!button)return;
    const [kind,id]=button.hasAttribute("data-delete-report")?["report",button.dataset.deleteReport]:button.hasAttribute("data-delete-diagnosis")?["diagnosis",button.dataset.deleteDiagnosis]:["vehicle",button.dataset.deleteVehicle];
    if(!confirm("Bu kaydı silmek istediğine emin misin?"))return;
    try{await request("delete_item",{method:"POST",body:{kind,id}});message("Kayıt silindi.");await load();}catch(err){message(err.message);}
  });
  load();
})();