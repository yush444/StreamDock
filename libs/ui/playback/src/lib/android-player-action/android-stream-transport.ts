import type { ResolvedPortalPlayback } from '@streamdock/shared/interfaces';

type StreamWindow = Window & {
    AndroidBridge?: {
        registerStream(url: string, headers: string, token: string): string;
        releaseStream(url: string, token: string): void;
    };
    __ANDROID_BRIDGE_TOKEN__?: string;
};

/** Owns only the engine URL; history, recovery and external handoffs keep the provider URL. */
export class AndroidStreamTransport {
    private releaseActive: (() => void) | undefined;

    apply(playback: ResolvedPortalPlayback): string {
        this.release();
        const android = globalThis.window as StreamWindow | undefined;
        const bridge = android?.AndroidBridge;
        const token = android?.__ANDROID_BRIDGE_TOKEN__;
        if (
            !token ||
            typeof bridge?.registerStream !== 'function' ||
            typeof bridge.releaseStream !== 'function' ||
            !/^https?:\/\//i.test(playback.streamUrl)
        )
            return playback.streamUrl;

        const headers: Record<string, string> = { ...playback.headers };
        for (const [name, value] of [
            ['User-Agent', playback.userAgent],
            ['Referer', playback.referer],
            ['Origin', playback.origin],
        ] as const) {
            if (!value) continue;
            for (const key of Object.keys(headers)) {
                if (key.toLowerCase() === name.toLowerCase())
                    delete headers[key];
            }
            headers[name] = value;
        }
        const url = bridge.registerStream(
            playback.streamUrl,
            JSON.stringify(headers),
            token
        );
        // A native startup failure stays visible as a playback failure, rather than
        // silently returning to the WebView connection that failed on mobile data.
        if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(url))
            throw new Error('Android stream transport unavailable');
        this.releaseActive = () => bridge.releaseStream(url, token);
        return url;
    }

    release(): void {
        this.releaseActive?.();
        this.releaseActive = undefined;
    }
}
