# CARPULSE — Teknik Güvenlik ve Veri Yönetişimi

**Kontrol listesi. Buradaki hedefler canlı sistemde test edilmeden uygulanmış sayılmaz.**

## 1. Mimari sınırlar

- Ön yüz yalnızca Supabase anon/publishable key kullanır; service-role key tarayıcıya, HTML'e veya public repoya konmaz.
- Yetki kontrolü Edge Function ve Postgres RLS tarafında yapılır; istemciden gelen owner/role alanlarına güvenilmez.
- Admin işlevleri ayrı yönetici rolü ve audit kaydı gerektirir.
- Üretim ve test ortamları ayrılır; testte sentetik veri kullanılır.
- Secrets yalnızca Vercel/Supabase secret store içinde tutulur; loglara yazılmaz.
- CORS, CSP, HSTS, frame-ancestors, nosniff ve referrer-policy başlıkları test edilir.
- Bağımlılıklar kilit dosyasıyla sabitlenir; güvenlik taraması ve düzenli güncelleme yapılır.

## 2. Veri minimizasyonu

- Araç bildirimi plaka/VIN/ruhsat fotoğrafı istemez.
- Serbest metin e-posta, telefon, plaka ve VIN için maskeleme/uyarı kontrolünden geçer.
- Dış forum hattı kullanıcı adı/avatar/profil ve ham gönderi gövdesi saklamaz.
- Analitik için IP, fingerprint ve uzun süreli takip kimlikleri tutulmaz.
- AI sağlayıcısına gönderim öncesi PII azaltımı yapılır; sağlayıcı, saklama ve model eğitimi şartları doğrulanır.
- Kişisel veriye erişim rol ve amaçla sınırlandırılır.

## 3. Kullanıcı hakları

Hesap dışa aktarma ve silme uçları erişim kontrolü, kötüye kullanım koruması, audit ve hata yönetimiyle test edilmelidir. Silme matrisi garaj, yorum, bildirim, avatar/storage nesneleri, alt işleyenler, yedekler ve yasal saklama istisnalarını kapsamalıdır. "Hesap silindi" yanıtı tek başına tüm kopyaların silindiğini kanıtlamaz.

## 4. Moderasyon ve şeffaflık

- Her kullanıcı bildirimi kullanıcı içeriği etiketi, tarih, araç varyantı, kaynak ve moderasyon durumu taşımalı.
- Her dış kaynak kaydı dış kaynak etiketi, yayıncı, kaynak URL, tarih, pazar ve çekim tarihi göstermeli.
- Resmî geri çağırma, üretici bülteni, kullanıcı deneyimi ve forum tartışması aynı güven seviyesiyle gösterilmemeli.
- Moderatör kararları aktör, zaman, gerekçe ve işlemle audit edilmeli.
- Şikâyet/telif/kişilik hakkı başvuruları izlenebilir olmalı.

## 5. AI güvenlik sınırları

- AI çıktısı "ön değerlendirme" olarak etiketlenir; kesin teşhis veya onarım talimatı değildir.
- Fren, direksiyon, yakıt, duman, aşırı ısınma ve yüksek voltaj bataryası gibi kritik konularda güvenli duruş ve profesyonel destek tavsiyesi öne çıkar.
- Model kaynakta bulunmayan arıza sıklığı, istatistik, geri çağırma veya güvenlik puanı uyduramaz.
- Kullanıcı verileri AI sağlayıcısına aktarılıyorsa aydınlatma, aktarım ve saklama değerlendirmesi yapılır.

## 6. Operasyonel kontroller

- Günlük yedekleme ve geri yükleme denemesi.
- Kritik admin işlemlerinde audit.
- Bağımlılık ve kod güvenliği taraması.
- Üretim erişimlerinde en az ayrıcalık ve düzenli erişim incelemesi.
- Olay müdahale planı: tespit, sınırlama, delil koruma, etki analizi, bildirim kararı, düzeltme ve kapanış.
- Veri ihlali prosedürü KVKK Kurulunun güncel karar ve süreleriyle hukukçu tarafından teyit edilir.
- Kaynak izni geçerli değilse dış veri otomasyonu kapalı kalır.

## 7. Kabul testleri

- [ ] Anon kullanıcı başka kullanıcının garajını/özel bildirimini okuyamıyor.
- [ ] Auth kullanıcı başkasının verisini değiştiremiyor.
- [ ] Admin endpoint'i sıradan kullanıcı token'ıyla çalışmıyor.
- [ ] Service-role secret public bundle içinde bulunmuyor.
- [ ] Hesap export yalnızca ilgili kullanıcının verisini veriyor.
- [ ] Hesap silme ilişkili kayıt ve dosyaları beklenen politikaya göre işliyor.
- [ ] PII taraması plaka/VIN/e-posta/telefon örneklerinde test edildi.
- [ ] Çerez tercihi öncesi analytics/reklam çerezi yazılmıyor.
- [ ] İzni olmayan forumlar fetch edilemiyor.
- [ ] Her teknik kayıtta kaynak, tarih, ülke/pazar ve doğrulama seviyesi görünüyor.
- [ ] Yedekten geri yükleme testi belgelendi.
- [ ] Güvenlik olayı ve telif kaldırma tatbikatı yapıldı.

## 8. Canlı Supabase denetimi — 30.12.2026

Bu bölüm Supabase projesinde yapılan salt-okunur denetim ve dört güvenlik ve performans düzeltmesinin sonucudur.

- [x] Proje durumu `ACTIVE_HEALTHY` olarak doğrulandı.
- [x] Public şemasındaki 22 tabloda RLS etkin olduğu doğrulandı.
- [x] Supabase güvenlik/performance/health kontrollerinde kritik bulgu bulunmadı.
- [x] `external_forum_touch_updated_at()` ve `external_forum_validate_catalog_match()` trigger fonksiyonlarının değiştirilebilir search_path uyarısı giderildi; iki fonksiyon için `search_path = ''` ayarı uygulandı.
- [x] `carpulse_notify_comment()`, `carpulse_notify_follow()`, `carpulse_notify_reaction()` ve `carpulse_notify_solution()` SECURITY DEFINER trigger fonksiyonlarında da search_path boşaltıldı; tüm tablo referansları zaten şema nitelikliydi.
- [x] Düzeltmeler `20261230112219_harden_external_forum_function_search_path`, `20261230112249_harden_notification_security_definer_search_path`, `20261230112310_revoke_direct_moderation_actions_ddl_privileges` ve `20261230112400_optimize_maintenance_reminders_rls_and_remove_duplicate_index` migration kayıtlarıyla veritabanına uygulandı ve repository migration dosyaları eklendi.
- [x] `moderation_actions` tablosundan anon, authenticated ve service_role için gereksiz TRUNCATE, REFERENCES ve TRIGGER yetkileri kaldırıldı; bu rollerin yedi tablo ayrıcalığı için yapılan kontrolünde tamamı false döndü.
- [x] `maintenance_reminders` RLS politikasında `auth.uid()` çağrısı satır başına tekrar değerlendirilmesin diye `(SELECT auth.uid())` initplan biçimine geçirildi.
- [x] `vehicle_issue_evidence` tablosundaki aynı ifadeyi ve sıralamayı kullanan yinelenen indeks kaldırıldı; bir eşdeğer indeks korundu.
- [ ] Supabase Auth'ta leaked-password protection kapalı bulundu. Dashboard'da Auth → Settings / Password Security bölümünden etkinleştirilmeli; mevcut bağlı Supabase yönetim araçlarında bu ayarı değiştiren bir işlem bulunmadığından otomatik olarak açılamadı.
- [ ] Gerçek kullanıcı oturumlarıyla negatif RLS/IDOR testleri, Edge Function kötüye kullanım testleri, yedekten geri yükleme ve canlı başlık taraması henüz tamamlanmadı.

**Kapsam notu:** Linter'ın "unused index" ve "unindexed foreign key" bulguları, yeni/boş tablolarda kullanım ölçümü sınırlı olduğundan bu aşamada otomatik olarak değiştirilmedi. Index silmek veya eklemek sorgu profili ve üretim trafiği görülmeden yapılmamalıdır.
