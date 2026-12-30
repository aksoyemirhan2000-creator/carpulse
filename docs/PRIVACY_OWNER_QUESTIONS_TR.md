# CARPULSE — Gizlilik/KVKK metni için ürün sahibinden gereken yanıtlar

Bu sorular yanıtlanmadan gizlilik ve KVKK metinleri nihai olarak yayımlanamaz. Hiçbir alan varsayımla doldurulmamıştır.

1. **Veri sorumlusu kim?**
   - Gerçek kişi veya şirketin tam yasal adı/unvanı nedir?
   - Tebligat ve başvuru adresi nedir?
   - Resmî başvuru için kullanılacak e-posta/KEP veya diğer doğrulanmış kanal nedir?
   - CARPULSE adına veri işleme kararlarını kim veriyor?

2. **Amaç ve hukuki sebep**
   - Hesap/oturum, garaj, sorun bildirimi, yorum, takip, moderasyon, güvenlik günlükleri, iletişim formu, AI ön analizi ve Plus duyuru listesi için amaçları ayrı ayrı teyit edin.
   - Her amaç bakımından hangi KVKK işleme şartına dayanılacak? (Sözleşmenin kurulması/ifası, hukuki yükümlülük, meşru menfaat, açık rıza veya diğer uygun şartlar hukukçu tarafından değerlendirilmeli.)
   - AI ön analizinde OpenAI'ye gönderilen metinler varsayılan olarak saklanacak mı, ne kadar süre?

3. **Saklama ve silme**
   - Hesap verileri, garaj, sorun/yorum, AI geçmişi, güvenlik logları, iletişim başvuruları ve Plus duyuru listesi için ayrı saklama süreleri nedir?
   - Silme talebinde yayımlanmış kullanıcı bildirimleri anonimleştirilsin mi, tamamen silinsin mi, yoksa kullanıcıya seçim mi sunulsun?
   - Yasal saklama veya uyuşmazlık istisnaları var mı?

4. **Yurt dışı aktarım**
   - Supabase projesinin veri bölgesi ve Vercel'in işlenen veriler bakımından bölgesi/alt işleyenleri nedir?
   - OpenAI API hesabının veri işleme koşulları, bölge/alt işleyenleri ve retention ayarları nedir?
   - Bu hizmetler kapsamında Türkiye dışına aktarım gerçekleşiyor mu? Gerçekleşiyorsa hangi KVKK aktarım mekanizması ve sözleşme eki kullanılacak?

5. **Çerez/analitik**
   - Üretimde hangi analitik, hata izleme, CDN veya üçüncü taraf çerezleri etkin?
   - Yalnızca zorunlu depolama mı kullanılacak, yoksa analitik/reklam için ayrıca izin arayüzü gerekiyor mu?

**Mevcut teknik doğrular:** Web sunumu Vercel'de; veri tabanı/kimlik doğrulama Supabase'te. Üye AI ön analizi kodu OpenAI Responses API'yi çağırıyor. Bunlar tek başına veri merkezi veya hukuki aktarım mekanizmasını kanıtlamaz.

**Durum:** Yanıtlar ve hukukçu onayı bekleniyor.