# StreamDock for iPhone

The arm64 preview runs on iPhone with iOS 17 or newer. Re-sign the IPA for your own device before installing, for example with [Sideloadly](https://sideloadly.io/). No personal certificates or profiles are included. This build has not been verified on a physical iPhone.

## Build

Use Node 22.23.2 and pnpm 10.33.0. On macOS install Xcode and the iOS SDK. On Windows set `IOS_TOOLS` to the directory containing `zig-x86_64-windows-0.14.1/zig.exe` and `rust-lld.exe` (LLVM linker from Rust 1.88). The Windows build uses the public declarations in AppleAPI.h.

From the repository root run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm --dir ios install --ignore-workspace --frozen-lockfile --ignore-scripts
pnpm run build:mobile
pnpm run build:ios
node ios/verify.cjs dist/ios/StreamDock-iOS-0.12.0.ipa dist/mobile/web
```

The verifier checks the device executable, linker signature and bundled assets before personal signing. Run `pnpm exec playwright install webkit` and `pnpm run test:mobile:ios` to exercise the WebKit UI with simulated native responses.

Use HTTPS where available. M3U and Xtream responses must be UTF-8 and at most 32 MiB each. Prefer HLS or compatible MP4. Direct TS and custom playback headers may not work in WebKit.
