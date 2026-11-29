# CARPULSE — Dış forum arşivi ingestion hattı

Durum: altyapı ve moderasyon kapısı kuruldu; **hiçbir forum kaynağı taramaya açılmadı ve gerçek forum kaydı içeri alınmadı.** Bunun nedeni izin doğrulamasının tamamlanmamasıdır. Dış kayıt sayısı şu an 0'dır.

## A. Mevcut ürün incelemesi

Canlı siteyi web görüntüleyicisiyle açma denemesi Vercel cache miss nedeniyle sonuç vermedi. Bunun yerine aktif kök `index.html`, Supabase şeması ve canlı tablo sayıları incelendi.

- Ön yüz: kök `index.html`; vanilla HTML/CSS/JavaScript, Supabase JS istemcisi.
- Katalog: 161 marka, 2.996 model, 31.366 motor/versiyon kaydı. Akış marka → model → varyant; varyantın `vehicle_variants.id` değeri araç/engine kimliği olarak kullanılıyor.
- Araç profili: Genel bakış, Sürücü deneyimleri, Teknik kayıtlar, Güvenlik & geri çağırmalar. Bu değişiklikle beşinci sekme olarak Dış kaynak forum arşivi eklendi.
- Arıza verileri: yayımlanmış CARPULSE kullanıcı bildirimi yok; arayüz bunu dürüstçe boş gösteriyor.
- Topluluk: yayımlanmış kullanıcı bildirimi 0; sahte içerik yok.
- Kronik arıza/teknik bülten kütüphanesi: 13 mevcut kanıt kaydı. Bunlar yeni forum kayıtlarından ayrı kalır.
- Yeni dış forum arşivi: 0 kayıt; otomatik yayınlama yok.

Önemli ayrım: `problem_reports` topluluk bildirimidir; `vehicle_issue_evidence` teknik kanıt kütüphanesidir; `external_forum_records` ise `source_type='external_forum'` ile ayrı bir kaynaktır. Güvenilirlik analiz sorgusu yalnızca `problem_reports` üzerinde kalır.

## B. Kaynak taraması ve izin kararı

İnceleme tarihi: 29 Kasım 2026. robots.txt adresleri web görüntüleyicisinden okunamadı. Bu nedenle hiçbir adayın robots izni varsayılmadı. Resmî API/RSS/sitemap adresi doğrulanamadı; kaynak listesi sayfaları görülmüş olsa da bunlar otomatik tarama izni değildir.

| Aday | Gözlenen URL / yapı | robots.txt | Kullanım koşulu özeti | API/RSS/sitemap | Karar |
|---|---|---|---|---|---|
| Oto Club Türkiye | `/forum/`, `/forum/terms/`, forum marka/bölüm listeleri | Doğrulanamadı | Forum herkese açık ve arama motorlarında indekslenebilir olduğunu söylüyor; gerçek isim ve profil verilerinin kullanımı da söz konusu. Bu, üçüncü taraf otomatik veri toplama lisansı değildir. Yönetim izni olmadan başka sitelere ait link/konu paylaşımına kısıt koyuyor. | Resmî RSS/API/sitemap doğrulanamadı; XenForo aktivite akışı görülmesi RSS izni anlamına gelmez. | **Belirsiz — atlandı** |
| Otomobil Forum | `/yardim/sartlar/`; XenForo yardım sayfası ve forum | Doğrulanamadı | İçerik sorumluluğu ve forum kuralları düzenleniyor; otomatik toplama veya metadata lisansı açıkça verilmemiş. | Doğrulanamadı | **Belirsiz — atlandı** |
| OtoForum.co | `/help/terms/` | Doğrulanamadı | Şartlar arama sonucunda içerik/telif haklarını saklı tutuyor ve izinsiz kopyalama/çoğaltma/ticari kullanımı yasaklıyor. Metadata derlemesi için açık izin doğrulanamadı. | Doğrulanamadı | **Belirsiz — atlandı** |
| CivicTurk | `/forums/{slug}.{id}`, `/help/terms` | Doğrulanamadı | Koşullar izinsiz kopyalamayı yasaklıyor; kullanıcı içerik haklarının kullanıcıda kaldığını belirtiyor. | Resmî RSS/API/sitemap doğrulanamadı | **Yasak/izin yok — atlandı** |

Kaynak referansları: Oto Club koşulları citeturn929467view1; Otomobil Forum koşulları citeturn929467view3; OtoForum.co koşulları citeturn976358search2; CivicTurk koşulları citeturn976358search3. Oto Club forum yapısı ve otomobil sorun başlıkları görülebiliyor, ancak bu içeriklerin okunabilir olması yeniden kullanım izni değildir citeturn341845search0.

**Sonuç:** izin belirsiz/yasak: Oto Club Türkiye, Otomobil Forum, OtoForum.co, CivicTurk. Bu kaynakların hepsi veri tabanında `fetch_enabled=false` olarak kayıtlıdır. Tarayıcı hiçbirini taramaz. Kaynak sahibi/yetkilisi tarafından açık izin ve robots.txt doğrulaması sağlanmadan kodda kaynak etkinleştirilmemelidir.

## C. Veri modeli

Migration: `supabase/migrations/202611290008_external_forum_ingestion.sql`; eşleşme tutarlılığı: `202611290010_external_forum_match_integrity.sql`

Tablolar:

- `external_forum_sources`: site adı, ana URL, robots/terms URL'leri, doğrulama durumu/zamanı, keşif adresi/türü ve `fetch_enabled`. DB constraint, robots + terms onayı ve kontrol tarihleri olmadan etkinleştirmeyi engeller.
- `external_forum_records`: istenen alanlar; `source_type` yalnızca `external_forum`; benzersiz `source_url`; kaynak tarihi ve çekilme tarihi; başlık, iki cümleye kadar özet, kategori, katalog FK'ları, eşleşme seviyesi, inceleme durumu, bağlantı durumu.
- `engine_id`, mevcut `vehicle_variants.id` alanına FK'dir.
- `brand_id` → `brands.id`; `model_id` → `vehicle_models.id`.
- `match_confidence=none` ise marka/model/motor FK'ları DB constraint ile NULL olmak zorunda.
- Public RLS yalnızca `status='published'` kayıtları gösterir. Kaynak kayıt defteri anon/authenticated rollerine kapalıdır. Yazma işlemleri yalnızca korumalı Edge Function service-role tarafında yapılır.
- Ham HTML, forum mesaj gövdesi, kullanıcı adı, avatar, profil URL'si veya yorum zinciri için kolon yoktur.

Kaynak adaylarını ekleyen migration: `supabase/migrations/202611290009_seed_forum_source_registry.sql`.

## D. İşlem hattı

Dosya: `scripts/ingest-external-forums.mjs` (Node 20+; harici npm paketi yok).

Akış:
1. Sadece `fetch_enabled=true`, `robots_status=allowed`, `terms_status=approved` kaynaklarını okur.
2. robots.txt'yi yeniden alır ve en uzun eşleşen Allow/Disallow kuralını uygular.
3. Yalnızca kayıtlı RSS veya sitemap keşif adresini kullanır. 2,5 saniye minimum bekleme, tek eşzamanlı akış, ETag/Last-Modified cache, 429/5xx için üstel geri çekilme uygular.
4. HTTPS ve aynı host kontrolü yapar; giriş/captcha/bot engeliyle karşılaşırsa aşmaya çalışmaz.
5. HTML bellekte işlenir; ham HTML ve mesaj gövdesi dosyaya/veritabanına yazılmaz. Kişisel veri kalıpları maskelenir.
6. Özet için varsayılan olarak LLM çağrısı kapalıdır. `--enable-llm` olmadan yalnızca keşif çıktısı verir; özet oluşturup kayıt yazmaz. LLM etkinse aşağıdaki prompt kullanılır ve çıktı iki cümle/PII doğrulamasından geçer.
7. Marka/model/motor yalnızca modelin çıkardığı açık ipuçlarının katalogla tam normalleştirilmiş eşleşmesiyle bağlanır. Marka+model tam eşleşmesi medium; motor varyantı da tam eşleşirse high; aksi halde none. Fuzzy eşleştirme yok.
8. Aynı URL unique constraint ile, çok benzer başlıklar başlık token benzerliği ile tekilleştirilir.
9. Her yeni kayıt `pending_review` olarak girer.

### LLM prompt

```text
CARPULSE external-forum metadata summarizer. Output only JSON:
{"summary":"...","category":"...","brand":"...","model":"...","engine":"...","model_year_from":null,"model_year_to":null,"mileage_km":null}.
Use only explicit facts in input. Never infer vehicle/model/engine/year/mileage.
If unknown use null or empty string. Summary must be Turkish, at most two original
sentences, no verbatim phrases from source, no usernames or personal data, no
diagnosis certainty. Do not label a problem chronic/common based on one discussion.
Category must be one of: Motor, Şanzıman, Elektrik / Elektronik, Soğutma,
Fren, Süspansiyon, Kaporta / İç trim, Diğer.
```

LLM özeti kaynak metnini doğrulanmış teknik gerçeğe dönüştürmez; her kayıt editör onayı bekler. Üçüncü tarafa metin gönderimi yalnızca açıkça `--enable-llm` seçilirse gerçekleşir. PII redaksiyonu uygulanır; buna rağmen forum metninde gözden kaçabilecek kişisel veri riski bulunduğundan kaynak etkinleştirme öncesi hukuki inceleme gereklidir.

## E. İnceleme / onay aracı

- Edge Function: `supabase/functions/external-forum-admin/index.ts`, deployed `external-forum-admin` v3, JWT doğrulaması açık.
- Yönetici erişimi `CARPULSE_ADMIN_EMAILS` secret allowlist'iyle kısıtlanır. Secret henüz yapılandırılmadıysa endpoint 503 verir; public yazma yoktur.
- CLI: `scripts/external-forum-admin.mjs`.
- İşlemler: list, approve, reject, edit, remove (soft remove), delete (hard delete), delete-source, check-links (sayfalı), bulk-approve.
- Toplu onay önce dry-run sayısı döndürür; en az bir filtre zorunludur. Gerçek yayın için `--apply --yes` gerekir.
- Kaynak silme işlemi önce o kaynağın tüm kayıtlarını siler, sonra kaynak satırını siler.
- Link kontrolünde 404/410 ve diğer başarısızlıklar `link_status='needs_check'` olur.

## F. Arayüz

Kök `index.html` içinde araç profiline beşinci sekme eklendi: **Dış kaynak forum arşivi**.

- Sadece `source_type='external_forum'` ve `status='published'` kayıtları sorgulanır.
- Model ID üzerinden eşleşir; motoru belirtilmiş kayıtlar yalnızca seçili varyantla eşleşirse gösterilir. Supabase sonuçları 500'lük sayfalarla çekilir; eski kayıtlar sayfa limitinde kaybolmaz.
- Tarih aralığı, kategori ve eskiden yeniye/yeniden eskiye sıralama filtreleri var.
- Kartta başlık, kısa özet, `Dış kaynak · [site]`, orijinal tarih ve kaynak linki görünür.
- Sabit uyarı: “Bu kayıtlar forumlardan derlenmiş dış kaynaklardır, CARPULSE kullanıcı bildirimi değildir ve doğrulanmış arıza istatistiği sayılmaz.”
- Güvenilirlik analizi sorgusu değişmedi; yalnızca `problem_reports` verisini sayar. Dış forum kayıtları topluluk sayısına veya arıza oranına eklenmez.

## G. Kurulum ve işletim

### Ortam değişkenleri

```bash
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=<publishable-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key> # yalnızca güvenli yerel CLI/ingestion ortamı
SUPABASE_ADMIN_JWT=<admin-user-access-token>
CARPULSE_ADMIN_EMAILS=<izinli-yönetici-e-postaları> # Edge Function secret
CRAWLER_CONTACT_EMAIL=<iletişim-e-postası>
OPENAI_API_KEY=<optional> # yalnızca --enable-llm seçilirse
OPENAI_MODEL=gpt-4.1-mini
```

Service role key'i tarayıcıya, Git'e veya istemci .env dosyasına koyma. `CARPULSE_ADMIN_EMAILS` değerini Supabase Function secret olarak ayrıca ayarla; admin endpoint aksi halde kapalı kalır.

### Sıra

1. Migration'lar zaten Supabase projesine uygulandı. Yeni kurulumda 008, 009 ve 010 migration'larını sırayla uygula.
2. `external-forum-admin` Edge Function v2 deploy edildi; JWT doğrulaması açık. Yönetici e-posta secret'ı tanımlanmadan kullanılamaz.
3. Kaynak izin kontrolü: robots.txt ve terms sayfalarını insan olarak incele; gerekiyorsa forum sahibinden yazılı izin al. Yalnızca izin doğrulandıktan sonra `robots_status='allowed'`, `terms_status='approved'`, kontrol zamanları, RSS/sitemap adresi ve `fetch_enabled=true` ayarlanabilir. Şu an hiçbir kaynak bu koşulları karşılamıyor.
4. Node 20+ ile:
   `node scripts/ingest-external-forums.mjs` — uygun kaynak yoksa hiçbir ağ isteği yapmadan çıkar.
5. Kaynak etkinleştirildikten sonra:
   `node scripts/ingest-external-forums.mjs` — keşif/LLM kapalı mod; yeni kayıt yazmaz.
   `node scripts/ingest-external-forums.mjs --enable-llm` — yalnızca OPENAI_API_KEY mevcutsa özet üretip pending_review kuyruğuna aktarır.
6. İnceleme:
   `node scripts/external-forum-admin.mjs list --status pending_review`
   `node scripts/external-forum-admin.mjs approve <record-id>`
   `node scripts/external-forum-admin.mjs reject <record-id>`
   `node scripts/external-forum-admin.mjs edit <record-id> --patch '{"summary":"..."}'`
   `node scripts/external-forum-admin.mjs bulk-approve --confidence high --category Motor` (yalnızca dry-run)
   `node scripts/external-forum-admin.mjs bulk-approve --confidence high --category Motor --apply --yes`
   `node scripts/external-forum-admin.mjs remove <record-id>` veya `delete <record-id>`
   `node scripts/external-forum-admin.mjs check-links`
   `node scripts/external-forum-admin.mjs delete-source <source-id>`

### REST uçları

Public read (RLS published only):
`GET /rest/v1/external_forum_records?select=*&source_type=eq.external_forum&status=eq.published&model_id=eq.<uuid>&order=source_published_at.desc`

Admin (JWT + allowlisted email):
`POST /functions/v1/external-forum-admin`
JSON actions: `list`, `import`, `approve`, `reject`, `edit`, `remove`, `delete_record`, `bulk_approve`, `delete_source`, `check_links`.

### Test plan

- Robots: Disallow path'inde crawler'ın istek yapmadığını; robots erişilemiyorsa kaynağın atlandığını doğrula.
- PII: test girdisinde e-posta, telefon, plaka, VIN ve kullanıcı adı örneklerini dene; DB'ye hiçbirinin yazılmadığını kontrol et.
- Alıntı: özetin kaynak cümlelerini birebir tekrarlamadığını manuel ve otomatik benzerlik kontrolüyle doğrula.
- Eşleştirme: yalnızca tam marka/model/motor eşleşmesinin high olduğunu; bilinmeyenin none + tüm FK NULL olduğunu test et.
- Silme: tek kayıt hard delete, soft remove ve kaynak silmede ilişkili kayıtların da silindiğini doğrula.
- Ek kontroller: pending_review varsayılanı; bulk dry-run'ın değişiklik yapmaması; yalnızca explicit confirm ile yayın; 404 link kontrolünün needs_check olması.

### Bilinen riskler

- robots.txt okunamadığı için kaynaklar şu an etkinleştirilemez.
- Forum şartları sonradan değişebilir; izin ve robots periyodik tekrar doğrulanmalıdır.
- LLM PII temizliğini yüzde yüz garanti edemez; insan moderasyonu şarttır.
- Generic HTML çıkarımı her forum motorunda aynı kalitede çalışmaz; site bazlı parser gerekir.
- Eski forum başlıkları silinmiş, düzenlenmiş veya bağlamından kopmuş olabilir.
- Model/yıl/motor başlıkta belirtilmiyorsa eşleşme yapılmaz; kapsam dışı kayıtlar kaybolmaz, none olarak kalır.

### Elle kontrol edilmesi gereken 5 konu

1. Forum sahibinden otomatik metadata toplama ve kısa özet yayımlama için yazılı izin gerekip gerekmediği.
2. robots.txt ve RSS/sitemap adreslerinin güncel ve izinli olup olmadığı.
3. Admin e-posta allowlist secret'ının doğru yöneticilerle yapılandırılması.
4. İlk gerçek kayıtların başlık, özet, tarih, kategori ve katalog eşleşmesinin tek tek doğrulanması.
5. Silme başvurusu geldiğinde kaynak kaydı, önbellek ve yedeklerdeki saklama/silme sürecinin işletilmesi.

## 9 değişmez kural — uyum raporu

1. Ayrı `external_forum` tablosu ve kaynak etiketi; topluluk tablosuna yazma yok.
2. Başlık + kaynak URL + tarih + kategori + en fazla iki cümle özet; tam metin saklama yok.
3. PII redaksiyonu/validasyonu; kullanıcı kimliği alanları yok; özet PII kontrolü.
4. Kesin katalog eşleşmesi; belirsiz eşleşme none ve FK NULL; kronik/yaygın iddiası yok.
5. Dört adayın robots.txt'i doğrulanamadı; kullanım şartları izin vermedi/belirsiz kaldı; hiçbiri taranmadı.
6. User-Agent açık; 2,5 saniye bekleme; tek bağlantı; cache metadata; exponential backoff.
7. Kayıt hard-delete, kaynak toplu silme, 404/410 needs_check.
8. Tüm importlar pending_review; tekli ve dry-run filtreli toplu onay; otomatik yayın yok.
9. Gerçek kaynak içeriği alınmadı; test/sahte kayıt üretilmedi; external_forum_records sayısı 0.
