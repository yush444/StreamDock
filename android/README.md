# StreamDock Android preview

This is an **unofficial, experimental Android shell based on IPTVnator**. It
packages IPTVnator's Angular phone layout in a WebView. The launcher uses its
own name and icon because the IPTVnator name and artwork are reserved for the
official project. The included code retains the upstream MIT copyright notice.
The source is based on upstream commit `910ff3870dc9ea7d32820c232c6e03dcdf669438`.

## Home content rails (0.9.0)

Saved playlists and the add-source card are followed by Continue Watching and
Recently Added, each with horizontally scrollable film/series posters. Continue
Watching excludes live channels, completed films and history without playback
progress. Series retain the existing next-episode continuation behavior.
Browser-backed Xtream sources now supply recently added films and series sorted
by provider timestamps, without requiring the desktop database.

## Approved brand kit (0.8.0)

The orange/charcoal theme and Inter/Poppins typography use the approved kit
in `tools/branding/brand-kit`. Original PNG symbols and wordmarks are used
without redrawing; platform-size icons are packaged by
`node tools/branding/generate-streamdock-icons.mjs`. Fonts and licenses are
bundled locally, so startup does not require Google Fonts connectivity.
The launcher and system bars share the charcoal background.

## Home and catalogue layout (0.7.0)

Android home always shows the saved playlists and an Add playlist card, including
before any viewing history exists. Portrait stacks the cards; landscape lays them
out in columns. The cards use the existing provider routes and add-source dialog.
Compact touch layouts use a single content grid track while the category drawer
is outside normal flow, so movies and series stay visible across rotation.

## Mobile live layout (0.6.0)

Android Xtream live pages put playback above channels in portrait and move the
source selector into the Live Categories drawer. Its toggle sits before the
channel category title. A small lower-right player information button opens
the programme panel; its collapsed strip no longer takes screen space. Touch
viewports up to 1200px use the context drawer in landscape too, closing it after
category selection and hiding keyboard shortcut launchers. Desktop layouts
and the native playback transport remain available.

## Embedded playback transport (0.5.0)

Video.js, HTML5 and ArtPlayer now load media through an on-device loopback
bridge using the same CompatNetwork client as Media3. HLS child playlists,
URI attributes (including keys and initialization maps), DASH BaseURLs and
segment templates resolve against the final upstream URL after redirects.
Video bytes stream directly; Range/Content-Range support retains VOD seeking.
Each playback has an unguessable URL and is canceled on replacement/teardown.
The listener binds only to 127.0.0.1, accepts the bundled app origin, and closes
with the Activity. Cookies/Authorization are not forwarded to other origins.
No remote relay is used. Browser codec/DRM limitations still apply; DASH license
requests configured outside the manifest continue to use the browser transport.

## Playback controls (0.4.0)

Viewport taps restore the shared dock even when Video.js cancels synthetic
clicks. A settings gear in the top-right corner follows the dock's visibility
and offers Video.js, HTML5, ArtPlayer and native Android Media3 playback.
Web video uses the authenticated Android bridge to keep the screen on while
playing; native Media3 also keeps its view awake while playing or buffering.
The wake request clears on pause, end, backgrounding and teardown.

## StreamDock branding (0.3.0)

Visible application names in all bundled languages, the welcome screen,
loading watermark, About screen and app icons use StreamDock branding.
`node tools/branding/generate-streamdock-icons.mjs` regenerates web, desktop
and TV icons from the original approved kit PNGs (run from the repository
root). Internal storage keys and
protocol identifiers remain compatible with existing profiles.

## Current scope

- Import local M3U/M3U8 files through Android's file picker.
- Import and refresh HTTP or HTTPS M3U/M3U8 URLs through a small native network bridge.
- Connect to HTTP or HTTPS Xtream Codes portals through the native bridge.
- Browse channels, search, use favorites, and play formats supported by Android
  WebView and the browser players. The player settings gear also opens the
  on-device Media3 player for HTTP(S) HLS, DASH and common video files.
- Stalker still requires a reachable IPTVnator web backend. The public parser
  endpoint may be unavailable.

This preview does not include desktop-only EPG/XMLTV, downloads, MPV/VLC,
or an embedded Stalker backend. Plain HTTP is
allowed because many IPTV providers require it; use only sources you trust.
No channels or subscriptions are included.

## Mobile network compatibility (0.2.0)

The native M3U/Xtream client and Android player resolve public source hostnames
with DNS over HTTPS (Cloudflare, then Google), using bootstrap IP addresses so
the resolver itself does not depend on the network's DNS. Local names use
system DNS; system DNS is also the final fallback if both resolvers fail.
Only hostname lookups go to these resolvers, not playlist URLs or credentials.
HTTP requests use HTTP/1.1 with the case-insensitive Host header spelled `hoSt`.
HTTPS certificate verification remains enabled.

These changes reproduce the simplest candidate from the local mobile-network
probe, which received HTTP responses in two trials. That probe did not include
an authenticated account or a stream and cannot certify provider compatibility.
Connection checks now show a native dialog with a redacted DNS, timeout, TLS,
HTTP or response-format reason. Since 0.5.0 the embedded browser players also
use this native transport for media; Media3 remains available in the engine picker.

## Build

Requirements: Node.js 22.23.2, pnpm 10.33.0, JDK 17, Android SDK platform 35,
Android build-tools 35.0.0, and Gradle 8.9. From the repository root:

```powershell
pnpm install --frozen-lockfile
pnpm nx build web --configuration=production
New-Item -ItemType Directory -Force android/app/src/main/assets/web | Out-Null
Copy-Item dist/apps/web/* android/app/src/main/assets/web -Recurse -Force
cd android
gradle assembleDebug
```

The APK is `android/app/build/outputs/apk/debug/app-debug.apk`. Install it on an
Android 8.0 or newer device. This is a debug build for personal testing, not a
Google Play release. Test it with your own legal playlist before relying on it.
