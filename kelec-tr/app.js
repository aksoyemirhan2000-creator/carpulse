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
    const response = await fetch('/api/kelec/config', { headers: { accept: 'application/json' }, cache: 'no-store' });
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
  $('user-email').textContent = session.user.email || 'Kelec kullanıcısı';
  await loadVehicles();
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = $('email').value.trim();
  message(authMessage, 'Giriş bağlantısı gönderiliyor…');
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + '/kelec-tr/' } });
  message(authMessage, error ? error.message : 'Giriş bağlantısı e-posta adresine gönderildi. Gelen kutunu kontrol et.', !!error);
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