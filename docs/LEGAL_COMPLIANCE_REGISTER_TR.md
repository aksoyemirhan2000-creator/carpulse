# CARPULSE — Türkiye Hukuki Uyum Sicili

**Durum: HAZIRLIK / AVUKAT İNCELEMESİ BEKLİYOR.** Bu belge hukuki görüş değildir ve hukuki uyumun tamamlandığını göstermez. Son gözden geçirme: 30.12.2026.

## 1. Ürün kapsamı

CARPULSE; araç kataloğu, teknik/güvenlik kayıtları, kaynak bağlantılı sürücü deneyimleri, kullanıcı içerikleri ve AI destekli ön değerlendirme sunan bilgi/topluluk platformudur. Platformun kendi içeriği, kullanıcı içeriği, resmî kayıt, dış kaynak bağlantısı ve editoryal özet birbirinden açıkça ayrılmalıdır.

Ücretli üyelik, reklam, pazar yeri, ilan, servis yönlendirme, sigorta/finansman aracılığı veya araç satışı eklenirse tüketici, mesafeli sözleşme, elektronik ticaret/ETBİS, reklam ve ödeme mevzuatı ayrıca değerlendirilmelidir.

## 2. Yayın öncesi zorunlu kapılar

| Alan | Tamamlanma ölçütü |
|---|---|
| İşletmeci kimliği | Gerçek kişi/tüzel kişi unvanı, tebligat adresi, iletişim ve varsa MERSİS/vergi bilgileri doğrulanmalı. |
| KVKK | Veri sorumlusu, amaç, hukuki sebep, alıcı grupları, aktarım ve saklama süreleri gerçek sistemle eşleşmeli. |
| Veri envanteri | Her veri alanı için amaç, hukuki sebep, alıcı, saklama, silme ve güvenlik kontrolü belgelenmeli. |
| VERBİS | Kayıt yükümlülüğü/istisna değerlendirmesi faaliyet ve güncel eşiklere göre hukukçu tarafından yapılmalı. |
| Yurt dışı aktarım | Supabase, Vercel, AI ve diğer alt işleyenlerin bölgesi, sözleşmesi ve KVKK m.9 aktarım mekanizması doğrulanmalı. |
| Çerezler | Zorunlu olmayan analitik/reklam çerezleri uygun tercih/izin öncesinde çalışmamalı. |
| Kullanıcı içerikleri | Moderasyon, şikâyet, telif/kişilik hakkı kaldırma ve itiraz prosedürü test edilmeli. |
| 5651 | İçerik sağlayıcı/yer sağlayıcı rolü ve uygulanabilir bildirim/saklama yükümlülükleri hukukçu tarafından sınıflandırılmalı. |
| Fikrî mülkiyet | Her görsel, logo, metin, veri kümesi, font ve yazılım bağımlılığının lisansı kaydedilmeli. |
| AI | Çıktı kesin teşhis/uzman görüşü gibi sunulmamalı; güvenlik kritik yönlendirme ve insan incelemesi tanımlanmalı. |

## 3. Veri işleme haritası — doğrulanacak taslak

| Kategori | Örnek | Amaç ve kontrol |
|---|---|---|
| Hesap | E-posta, kullanıcı kimliği, oturum | Hesap yönetimi; minimum veri, doğrulama, silme akışı |
| Profil | Takma ad, avatar | Gerçek ad zorunlu değil; herkese açık alan kullanıcı kontrolünde |
| Garaj | Marka/model/yıl, kilometre | Plaka, VIN, ruhsat görseli talep edilmemeli |
| Bildirim | Arıza, belirti, bakım deneyimi | Serbest metin PII taraması ve maskeleme |
| Moderasyon | Bildirim, karar, itiraz | Rol tabanlı erişim, audit, süreli saklama |
| Teknik günlük | Güvenlik ve hata kayıtları | Gereksiz IP/User-Agent tutulmamalı |
| Destek | E-posta ve talep | Talep çözümü için gerekli süre |
| Analitik | Toplulaştırılmış kullanım | Varsayılan kapalı/çerezsiz; izleyici profilleme yok |
| AI istemi | Araç belirti metni | PII azaltımı; sağlayıcı ve aktarım açıklaması |

Bu tablo canlı veritabanı, log ve üçüncü taraf yapılandırmalarıyla karşılaştırılmadan kesin veri envanteri değildir.

## 4. İlgili kişi başvuru akışı

1. Erişim, düzeltme, silme/yok etme, itiraz, içerik kaldırma ve telif taleplerini ayrı kategorilerde al.
2. Talebin niteliğiyle orantılı kimlik doğrulaması yap; gereksiz kimlik kopyası toplama.
3. Başvuruyu takip numarasıyla kaydet.
4. KVKK m.13 ve güncel ikincil mevzuattaki usul/süreye uygun cevap ver; hukukçu teyidi al.
5. Silme taleplerinde yedek, log, alt işleyen ve yasal saklama istisnalarını kontrol et; sonucu kaydet.

Gerçek işletme e-posta adresi ve posta adresi belirlenmeden örnek iletişim bilgisi yayımlanmaz.

## 5. 5651 ve içerik yönetimi

5651 kapsamında içerik sağlayıcı ve yer sağlayıcı rollerinin ayrımı, tanıtıcı bilgi, bildirim, trafik bilgisi saklama ve hukuka aykırı içerik bildirimi süreçleri CARPULSE'ın gerçek işletme modeline göre uzman hukukçu tarafından belirlenmelidir. Teknik barındırma sağlayıcısı kullanmak CARPULSE'ın rolünü otomatik olarak belirlemez.

## 6. Sözleşme ve politika paketi

- Kullanım koşulları ve kullanıcı içerik lisansı
- KVKK aydınlatma metni: amaç, hukuki sebep, alıcı ve aktarım ayrı ayrı
- Gizlilik ve veri işleme politikası
- Çerez bildirimi ve tercih yönetimi
- Topluluk kuralları ve moderasyon politikası
- Telif/marka ihlali bildirimi ve itiraz prosedürü
- AI ön değerlendirme sorumluluk sınırları
- Destek, şikâyet ve KVKK başvuru prosedürü
- Hizmet sağlayıcı veri işleme sözleşmeleri, alt işleyen ve aktarım kayıtları

## 7. Resmî kaynaklar

- KVKK Kurumu: https://www.kvkk.gov.tr/
- Aydınlatma yükümlülüğü duyurusu: https://www.kvkk.gov.tr/Icerik/6765/AYDINLATMA-YUKUMLULUGUNUN-YERINE-GETIRILMESI-HAKKINDA-KAMUOYU-DUYURUSU
- Çerez kararı 2022/1358: https://www.kvkk.gov.tr/Icerik/7595/2022-1358
- 5651 sayılı Kanun: https://www.mevzuat.gov.tr/MevzuatMetin/1.5.5651.htm
- TÜRKPATENT: https://www.turkpatent.gov.tr/

## 8. Yayın onayı kontrol listesi

- [ ] İşletmeci ve iletişim bilgileri doğrulandı.
- [ ] Veri envanteri canlı sistemle eşleşiyor.
- [ ] VERBİS yükümlülüğü değerlendirildi.
- [ ] Yurt dışı aktarım ve alt işleyen mekanizmaları doğrulandı.
- [ ] Çerez tercihleri test edildi.
- [ ] KVKK başvuru/silme akışı uçtan uca test edildi.
- [ ] Telif/kişilik hakkı kaldırma akışı test edildi.
- [ ] 5651 rol ve yükümlülükleri için hukukçu görüşü alındı.
- [ ] Tüm varlıkların lisansları envantere işlendi.
- [ ] Marka benzerlik araştırması ve başvuru stratejisi tamamlandı.
- [ ] Avukat incelemesi ve yazılı yayın onayı alındı.
