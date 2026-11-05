# StreamDock approved identity

Canonical design source: the unchanged approved kit in `brand-kit/`, including
its README, handoff, tokens and SHA-256 manifest. Do not redraw or recolor logos.

From the repository root, run:

```sh
node tools/branding/generate-streamdock-icons.mjs
```

This copies original symbol/wordmark PNGs into web assets and packages the original
app icon into existing web, desktop, TV and Android icon slots. Supplied matching
32/64/128/256/512 PNGs are copied byte-for-byte; additional packaging sizes are
proportional raster resizes. ICO/ICNS containers wrap those PNGs. The Android
launcher bitmap references the original PNG, replacing the previous blue vector.

Theme and control colors are maintained in `apps/web/src/m3-theme.scss` and
`libs/ui/playback/src/lib/player-controls/_player-palette.scss`. Exact brand
orange fills use charcoal foregrounds; light-theme text uses darker tonal orange
for contrast. Original white wordmarks have a charcoal plate in both themes.

Local Inter (UI 400/500/600/700) and Poppins (headings 700) WOFF2 files, original
Unicode ranges, OFL licenses and upstream URLs live in
`apps/web/src/assets/brand/fonts/`. No runtime Google Fonts request is needed.

`apps/web-e2e/src/streamdock-brand.e2e.ts` verifies typography, both themes,
wordmark loading and the 32/64/128 icon assets, with screenshots. Android layout,
player controls and stream transport have adjacent browser regression flows.
