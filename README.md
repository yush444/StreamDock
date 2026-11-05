<p align="center">
  <img src="apps/web/src/assets/brand/streamdock-wordmark-horizontal-transparent.png" alt="StreamDock" width="420">
</p>

# StreamDock

**Kendi yayın listelerin için açık kaynak video oynatıcı.**

StreamDock, [IPTVnator](https://github.com/4gray/iptvnator) tabanlı, bağımsız bir
uyarlamadır. Android telefon arayüzüne, dokunmatik oynatma kontrollerine ve
StreamDock görsel kimliğine odaklanır. Kanal, yayın listesi veya abonelik sağlamaz.

## Android önizleme · 0.9.0

- Yerel dosyadan veya URL ile M3U/M3U8 listeleri ekleme.
- Xtream Codes kaynakları; canlı yayın, film ve dizi katalogları.
- Kayıtlı listeler, İzlemeye Devam Et ve Yeni Eklenenler bölümleri.
- Dikey/yatay telefon düzeni ve dokunmatik oynatıcı kontrolleri.
- Video.js, HTML5, ArtPlayer ve yerel Android Media3 oynatıcı seçimi.
- Cihaz üzerinde çalışan akış köprüsü; yerel paketlenmiş fontlar ve marka varlıkları.

Android 8.0 veya üstü gerekir. Bu sürüm **deneysel bir debug APK'sıdır**;
Google Play sürümü değildir. Gerçek cihaz ve sağlayıcı uyumluluğu değişebilir.
Stalker/Ministra için erişilebilir bir web arka ucu gerekir. Masaüstüne özgü
EPG/XMLTV, MPV/VLC ve indirmeler Android önizlemesine dahil değildir.

[Android 0.9.0 APK indir](https://github.com/yush444/StreamDock/releases/download/android-v0.9.0/StreamDock-Android-0.9.0.apk) ·
[Tüm sürümler](https://github.com/yush444/StreamDock/releases)
[Kurulum, derleme ve kapsam](android/README.md) ·
[0.9.0 sürüm notları](docs/releases/android-0.9.0.md)

<img src="docs/screenshots/android-home-0.9.0.png" alt="StreamDock Android ana ekranı" width="300">

*Örnek verilerle tarayıcıda alınmış telefon arayüzü önizlemesi.*

## Kaynaktan çalıştırma

Bu depo Angular, Electron, web/PWA, deneysel TV istemcisi ve Android kaynaklarını
içerir. İlk StreamDock dağıtımının odağı Android önizlemesidir; diğer platformlar
için StreamDock kurulum paketleri bu paylaşıma dahil değildir.

Node sürümü [`.nvmrc`](.nvmrc), pnpm sürümü ise
[`package.json`](package.json) içindeki `packageManager` alanında belirtilir.

```sh
pnpm install --frozen-lockfile
pnpm run serve:frontend
```

Android derlemek için [Android rehberini](android/README.md) izleyin.
`package.json` içindeki 0.25.0, kaynak alınan monoreponun sürümüdür;
Android uygulamasının 0.9.0 sürümü `android/app/build.gradle` içinde tanımlanır.

## Köken ve lisans

Kaynak alınan IPTVnator commit'i:
[`910ff3870dc9ea7d32820c232c6e03dcdf669438`](https://github.com/4gray/iptvnator/commit/910ff3870dc9ea7d32820c232c6e03dcdf669438).
Bu depo, o temel üzerindeki StreamDock değişikliklerinin ayrı bir kaynak
anlık görüntüsüyle başlatılmıştır. Özgün proje geçmişi upstream depodadır.
StreamDock, resmî IPTVnator yayını değildir.

Kod [MIT lisansı](LICENSE.md) ile paylaşılır; özgün 4gray telif bildirimi
korunmuştur. Paketlenmiş üçüncü taraf fontların kendi lisansları
[`apps/web/src/assets/brand/fonts`](apps/web/src/assets/brand/fonts) altındadır.
Özgün proje belgesi [arşivlenmiştir](README.upstream.md); oradaki ürün,
sürüm, indirme ve sponsorluk bağlantıları IPTVnator'a aittir.

## English

StreamDock is an independent, open-source adaptation of IPTVnator focused on an
experimental Android phone experience, touch controls and StreamDock branding.
Bring your own lawful M3U/M3U8 or Xtream source; no channels, subscriptions or
playlists are included. Android 0.9.0 is a debug preview for Android 8.0+.
Desktop, web/PWA and experimental TV sources are retained, but this distribution
does not include StreamDock desktop installers. See the
[Android guide](android/README.md), [release notes](docs/releases/android-0.9.0.md)
and [MIT license](LICENSE.md). StreamDock is not an official IPTVnator release.
