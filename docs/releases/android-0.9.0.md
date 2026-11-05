# StreamDock Android 0.9.0 — Önizleme

İlk GitHub paylaşımı, mevcut 0.9.0 Android önizlemesini ve karşılık gelen
StreamDock kaynaklarını bir araya getirir.

## Özellikler

- Turuncu/kömür StreamDock teması, uygulama ikonları ve yerel Inter/Poppins fontları.
- Telefon için ana ekran ve canlı yayın yerleşimi; dikey/yatay katalog görünümü.
- İzlemeye Devam Et ve Yeni Eklenenler için yatay film/dizi afişleri.
- Dokunmatik kontroller ve Video.js / HTML5 / ArtPlayer / Media3 seçimi.
- HTTP(S), HLS ve DASH için cihaz üzerinde yerel akış köprüsü.

## Paket

- Dosya: `StreamDock-Android-0.9.0.apk`
- Uygulama kimliği: `dev.streamdock.player`
- Sürüm: `0.9.0` / kod `9`
- Minimum Android: `8.0` (API 26)
- Tür: debug önizleme; Google Play veya üretim imzalı bir sürüm değildir.
- SHA-256: `d41ba86665b03f2728dd15ffede9393c2afd6027ab5ece96dfeeb5142bb2ba08`

APK'yı Releases bölümünden indirip Android'in dosya yükleme ekranıyla kurun.
Android, dosyayı açtığınız uygulamaya yükleme izni vermenizi isteyebilir.
Ardından kendi yayın kaynağınızı ekleyin. APK herhangi bir abonelik içermez.

## Bilinen sınırlar

Önceki 0.9.0 doğrulama kaydında üretim web/Android derlemeleri, odaklı birim
testleri ve örnek verilerle tarayıcı senaryoları başarılıdır. Bu kayıt gerçek
telefon veya emülatörde kurulum ve gerçek abonelik yayını testi içermez.
İlk GitHub hazırlığı için çalıştırılan yeni kontroller ayrıca yayın hazırlık
raporunda tutulur; önceki sonuçlar yeni bir cihaz testi anlamına gelmez.

Stalker/Ministra erişilebilir bir web arka ucu gerektirir. WebView codec/DRM
sınırları geçerlidir. Masaüstü EPG/XMLTV, MPV/VLC ve indirmeler bu Android
önizlemesinde bulunmaz. Ağ uyumluluğu sağlayıcıya ve cihaza bağlıdır.

## English

Experimental Android 0.9.0 debug preview. Includes StreamDock branding, phone
layouts, Continue Watching / Recently Added rails, touch controls, selectable
browser/native players and an on-device media bridge. Requires Android 8.0+.
No channels or subscriptions are provided. Previous validation used mock
catalogues; installation and playback with a real subscription on a physical
device or emulator have not been verified for this build.
