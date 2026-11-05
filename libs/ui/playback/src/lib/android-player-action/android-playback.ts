import type { ResolvedPortalPlayback } from '@iptvnator/shared/interfaces';

type AndroidPlaybackWindow = Window & {
    AndroidBridge?: {
        play(url: string, title: string, headers: string, token: string): void;
    };
    __ANDROID_BRIDGE_TOKEN__?: string;
};

export function androidPlaybackAvailable(): boolean {
    return (
        typeof (globalThis.window as AndroidPlaybackWindow | undefined)
            ?.AndroidBridge?.play === 'function'
    );
}

export function openAndroidPlayback(
    url: string,
    title: string,
    playback: ResolvedPortalPlayback | null
): void {
    const android = globalThis.window as AndroidPlaybackWindow | undefined;
    const token = android?.__ANDROID_BRIDGE_TOKEN__;
    if (!androidPlaybackAvailable() || !token || !/^https?:\/\//i.test(url))
        return;
    const headers: Record<string, string> = { ...playback?.headers };
    if (playback?.userAgent) headers['User-Agent'] = playback.userAgent;
    if (playback?.referer) headers['Referer'] = playback.referer;
    if (playback?.origin) headers['Origin'] = playback.origin;
    android!.AndroidBridge!.play(url, title, JSON.stringify(headers), token);
}
