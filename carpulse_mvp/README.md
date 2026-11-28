# CARPULSE MVP

Mobil uyumlu Türkçe/İngilizce otomobil topluluğu prototipi.

## Supabase Auth bağlantısı
`index.html` dosyasındaki şu iki sabiti kendi Supabase projenizden alınan değerlerle değiştirin:
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`

Değerler Supabase Dashboard → Project Settings → API bölümündedir. Yalnızca Project URL ve Publishable key (`sb_publishable_...`) kullanın. `service_role` veya `sb_secret_...` anahtarlarını tarayıcı koduna koymayın.

## Yayınlama
Dosyaları GitHub deposundaki mevcut dosyalarla değiştirin. Vercel, GitHub bağlantısı açıksa yeni commit sonrasında otomatik deploy yapar.

## Not
Bu sürüm e-posta/şifre ile kayıt ve giriş arayüzü içerir. E-posta doğrulaması Supabase Auth ayarlarına bağlıdır. Gerçek araç kayıtları, forum gönderileri ve moderasyon henüz sonraki geliştirme adımlarıdır.
