insert into public.external_forum_sources
(source_site,base_url,robots_url,terms_url,robots_status,terms_status,fetch_enabled,notes)
values
('Oto Club Türkiye','https://www.otoclubturkiye.com','https://www.otoclubturkiye.com/robots.txt','https://www.otoclubturkiye.com/forum/terms/','unverified','unverified',false,'Robots.txt bu incelemede doğrulanamadı. Kurallar forumun herkese açık olduğunu ve gerçek isimle paylaşım yapıldığını belirtiyor; otomatik veri toplama/lisans izni açık değil. Yönetim izni olmadan dış site bağlantılarıyla ilgili konu/link paylaşımı da kısıtlanıyor. Atlandı.'),
('Otomobil Forum','https://www.otomobilforum.com','https://www.otomobilforum.com/robots.txt','https://www.otomobilforum.com/yardim/sartlar/','unverified','unverified',false,'Robots.txt doğrulanamadı. Kullanım koşulları içerik ve moderasyon sorumluluğunu düzenliyor ancak otomatik metadata toplama izni açık değil. Atlandı.'),
('OtoForum.co','https://otoforum.co','https://otoforum.co/robots.txt','https://otoforum.co/help/terms/','unverified','unverified',false,'Robots.txt ve koşullar bu incelemede doğrulanamadı; arama sonucu koşulları içerik telifini saklı tutuyor ve izinsiz tam kopyalamayı yasaklıyor. İzin belirsiz; atlandı.'),
('CivicTurk','https://civicturk.com','https://civicturk.com/robots.txt','https://civicturk.com/help/terms','unverified','prohibited',false,'Robots.txt doğrulanamadı. Koşullar izinsiz kopyalamayı yasaklıyor ve kullanıcı içeriğinin haklarının kullanıcıda kaldığını belirtiyor; ayrı yazılı izin olmadan ingestion yapılmayacak.')
on conflict(source_site) do update set
base_url=excluded.base_url,robots_url=excluded.robots_url,terms_url=excluded.terms_url,
robots_status=excluded.robots_status,terms_status=excluded.terms_status,
fetch_enabled=false,notes=excluded.notes,updated_at=now();