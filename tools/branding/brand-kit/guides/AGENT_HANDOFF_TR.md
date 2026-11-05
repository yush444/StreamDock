# StreamDock — Diğer ajana aktarım talimatları

Sen StreamDock uygulamasının arayüzünü uygulayan ajansın. Bu ZIP dosyası ürünün onaylanmış görsel marka kitidir.

## Görev

- Mevcut ürün işlevlerini koruyarak uygulama içindeki renkleri, logoları, butonları, gezinme elemanlarını ve varsa splash ekranını bu marka sistemine uyarla.
- İkon için `assets/icons/streamdock-app-icon-original.png` (ve uygun çözünürlük sürümleri), arayüzde şeffaf logo için `assets/logos/streamdock-symbol-transparent.png`, başlık/karşılama için `assets/logos/streamdock-wordmark-horizontal-transparent.png` kullan.
- Kaynak dosyaların en-boy oranını koru, logoları esnetme.
- Temel koyu zemin `#121212`; ana vurgu `#FF7A00`; ikinci vurgu `#FF9F1C`; açık vurgu `#FFC145`; metin `#F5F5F5`.
- Başlıklarda Poppins Bold 700, uygulama metinlerinde Inter Regular 400 kullan. Fontlar yüklü değilse uygun şekilde ekle veya sistem fallback kullan.
- Birincil aksiyon düğmeleri turuncu/altın gradyan olabilir; metin ve ikonlarda yeterli kontrast sağla. Metin ve erişilebilirlik kontrolünü unutma.
- UI teması göz yormayan, yüksek kontrastlı, koyu ve modern medya oynatıcı yaklaşımında olmalı. Gelişigüzel neon efektler ekleme; logodaki turuncu parıltıyı gerektiği kadar kullan.
- Var olan mimariye/teknoloji yığınına uy; dosyaları doğru public/assets klasörüne aktar, referans yollarını güncelle.

## Kesin tasarım kaynağı

- `tokens/brand-tokens.json` — renkler/marka metadatası
- `tokens/brand.css` — hazır CSS değişkenleri (web/desktop web teknolojileri için)
- `assets/reference/streamdock-brand-board.png` — onaylanan görsel konsept

## Teslim kontrol listesi

- Açık/koyu arka planda şeffaf logoyu kontrol et (asıl hedef koyu tema).
- 32/64/128 px ikonları gerçek uygulama içinde kontrol et.
- Hover, focus, disabled ve loading durumlarında tasarım tutarlılığını koru.
- Menü, oynatıcı kontrolleri, ayarlar ve hata mesajlarının okunurluğunu doğrula.
- DPI ile ilgili ileride eklenebilecek isteğe bağlı ağ araçlarının varlığını varsayarak ikonun anlamını değiştirme; uygulamanın ana kimliği streaming/playback'tir.

## Uyarı

Bu kitte kaynak SVG veya font binary dosyaları yoktur. Logoları elle yeniden çizmek yerine PNG varlıklarını kullan. Tasarım panosu bir konsepttir; çalışma garantisi olan UI kodu değildir.
