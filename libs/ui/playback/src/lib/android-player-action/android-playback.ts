import type { ResolvedPortalPlayback } from '@streamdock/shared/interfaces';

type AndroidPlaybackWindow = Window & {
    AndroidBridge?: {
        play(url: string, title: string, headers: string, token: string): void;
        playWithOptions?(
            url: string,
            title: string,
            headers: string,
            options: string,
            token: string
        ): void;
    };
    __ANDROID_BRIDGE_TOKEN__?: string;
};

export interface AndroidPlaybackOptions {
    startTime?: number;
    isLive?: boolean;
    onProgress?: (event: {
        currentTime: number;
        duration: number;
        playing: boolean;
        final: boolean;
    }) => void;
}

let releaseProgress: (() => void) | undefined;

export function androidPlaybackAvailable(): boolean {
    return (
        typeof (globalThis.window as AndroidPlaybackWindow | undefined)
            ?.AndroidBridge?.play === 'function'
    );
}

export function openAndroidPlayback(
    url: string,
    title: string,
    playback: ResolvedPortalPlayback | null,
    options: AndroidPlaybackOptions = {}
): void {
    const android = globalThis.window as AndroidPlaybackWindow | undefined;
    const token = android?.__ANDROID_BRIDGE_TOKEN__;
    if (!androidPlaybackAvailable() || !token || !/^https?:\/\//i.test(url))
        return;
    const headers: Record<string, string> = { ...playback?.headers };
    if (playback?.userAgent) headers['User-Agent'] = playback.userAgent;
    if (playback?.referer) headers['Referer'] = playback.referer;
    if (playback?.origin) headers['Origin'] = playback.origin;
    releaseProgress?.();
    const bridge = android!.AndroidBridge!;
    if (!bridge.playWithOptions) {
        bridge.play(url, title, JSON.stringify(headers), token);
        return;
    }
    const session = crypto.randomUUID();
    const isLive = options.isLive ?? playback?.isLive ?? !playback?.contentInfo;
    const onProgress = (event: Event): void => {
        const value = (event as CustomEvent).detail;
        if (!value || value.session !== session || value.url !== url || isLive)
            return;
        if (
            !Number.isFinite(value.currentTime) ||
            value.currentTime < 0 ||
            !Number.isFinite(value.duration) ||
            value.duration <= 0 ||
            value.currentTime > value.duration + 1
        )
            return;
        options.onProgress?.({
            currentTime: value.currentTime,
            duration: value.duration,
            playing: value.playing === true,
            final: value.final === true,
        });
        if (value.final === true) releaseProgress?.();
    };
    android!.addEventListener('streamdock-native-progress', onProgress);
    releaseProgress = () =>
        android!.removeEventListener('streamdock-native-progress', onProgress);
    const startTime = isLive
        ? 0
        : (options.startTime ?? playback?.startTime ?? 0);
    bridge.playWithOptions(
        url,
        title,
        JSON.stringify(headers),
        JSON.stringify({
            session,
            isLive,
            startTime: Number.isFinite(startTime) ? Math.max(0, startTime) : 0,
        }),
        token
    );
}
