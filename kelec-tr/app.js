import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const $ = (id) => document.getElementById(id);
const authBox = $('auth');
const dashboard = $('dashboard');
const authMessage = $('auth-message');
const garageMessage = $('garage-message');
let supabase;

function message(node, text, error=false) { node.textContent=text; node.style.color=error?'#ff9a9a':'var(--cyan)'; }
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

async function init() {
  try {
    const response = await fetch('/api/kelec-config', { headers: { accept: 'application/json' }, cache: 'no-store' });
    if (!response.ok) throw new Error('Sunucu yapılandırması henüz tamamlanmamış.');
    const config = await response.json();
    if (!config.url || !config.key) throw new Error('Supabase bağlantı ayarları eksik.');
    supabase = createClient(config.url, config.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    const { data: { session } } = await supabase.auth.getSession();
    await renderSession(session);
    supabase.auth.onAuthStateChange((_event, session) => { queueMicrotask(() => renderSession(session)); });
  } catch (error) {
    message(authMessage, error.message || 'Bağlantı kurulamadı.', true);
  }
}

async function renderSession(session) {
  const signedIn = !!session?.user;
  authBox.classList.toggle('hidden', signedIn);
  dashboard.classList.toggle('hidden', !signedIn);
  $('logout').classList.toggle('hidden', !signedIn);
  if (!signedIn) return;
  $('user-email').textContent = session.user.email || 'CARPULSE kullanıcısı';
  await loadVehicles();
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = $('email').value.trim();
  const button = $('login-form').querySelector('button[type="submit"]');
  if (!supabase) {
    message(authMessage, 'Bağlantı henüz hazır değil. Sayfayı yenileyip tekrar dene.', true);
    return;
  }
  if (!email) {
    message(authMessage, 'Lütfen geçerli bir e-posta adresi gir.', true);
    return;
  }

  button.disabled = true;
  button.textContent = 'Gönderiliyor…';
  message(authMessage, 'Supabase e-posta servisine bağlanılıyor…');

  try {
    const request = supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.origin + '/kelec-tr/' }
    });
    const result = await Promise.race([
      request,
      new Promise((_, reject) => setTimeout(() => reject(new Error(
        'Supabase 20 saniye içinde yanıt vermedi. Ağ bağlantısını ve Supabase Auth e-posta/SMTP ayarlarını kontrol et.'
      )), 20000))
    ]);
    if (result.error) {
      const raw = result.error.message || 'Bilinmeyen doğrulama hatası.';
      const lower = raw.toLowerCase();
      if (lower.includes('email address not authorized') || lower.includes('email_address_not_authorized')) {
        throw new Error('Supabase varsayılan e-posta servisi bu adresi kabul etmiyor. Herkese e-posta göndermek için özel SMTP kurulmalı.');
      }
      if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')) {
        throw new Error('E-posta gönderim sınırına ulaşıldı. Supabase varsayılan servisi saatte yalnızca 2 e-posta gönderir; özel SMTP kurulmalı.');
      }
      throw new Error(raw);
    }
    message(authMessage, 'Giriş bağlantısı gönderildi. Gelen kutunu ve Gereksiz/Spam klasörünü kontrol et.');
  } catch (error) {
    message(authMessage, error.message || 'E-posta gönderilemedi. Biraz sonra tekrar dene.', true);
  } finally {
    button.disabled = false;
    button.textContent = 'Giriş bağlantısı gönder';
  }
});

$('logout').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();
  if (error) message(authMessage, error.message, true);
});

async function loadVehicles() {
  const { data, error } = await supabase.from('kelec_vehicles')
    .select('id,model,model_year,nickname,created_at').order('created_at', { ascending: false });
  if (error) {
    message(garageMessage, 'Garaj tablosu henüz etkin değil. Veritabanı migration adımı bekleniyor.', true);
    return;
  }
  $('vehicle-count').textContent = data.length;
  $('vehicles').innerHTML = data.map(v => `<article class="vehicle"><div><strong>${escapeHtml(v.nickname || v.model)}</strong><small>${escapeHtml(v.model)} ${v.model_year ? '· ' + escapeHtml(v.model_year) : ''}</small></div><small>Bağlantı bekleniyor</small></article>`).join('');
}

$('vehicle-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const model = $('model').value.trim();
  const year = $('year').value ? Number($('year').value) : null;
  const nickname = $('nickname').value.trim() || null;
  if (!model || (year && (year < 1990 || year > 2035))) {
    message(garageMessage, 'Model ve model yılı bilgilerini kontrol et.', true); return;
  }
  const { error } = await supabase.from('kelec_vehicles').insert({
    user_id: user.id, provider: 'manual', make: 'Renault', model, model_year: year, nickname
  });
  if (error) { message(garageMessage, 'Araç kaydedilemedi. Veritabanı migration ve RLS ayarlarını kontrol et.', true); return; }
  $('vehicle-form').reset();
  message(garageMessage, 'Araç garajına eklendi.');
  await loadVehicles();
});

init();