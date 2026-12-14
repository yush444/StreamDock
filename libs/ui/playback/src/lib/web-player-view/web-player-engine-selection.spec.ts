import { signal } from '@angular/core';
import type { ResolvedPortalPlayback } from '@streamdock/shared/interfaces';
import { PlayerEngineSelection } from '../player-controls/player-engine-selection';
import { connectWebPlayerEngineSelection } from './web-player-engine-selection';
import { openAndroidPlayback } from '../android-player-action/android-playback';

describe('playback engine picker', () => {
    const android = window as Window & {
        AndroidBridge?: { play: jest.Mock };
        __ANDROID_BRIDGE_TOKEN__?: string;
    };
    const playback: ResolvedPortalPlayback = {
        streamUrl: 'https://media.example/movie.m3u8',
        title: 'Movie',
        headers: { Authorization: 'example-token' },
        userAgent: 'StreamDock',
        referer: 'https://media.example/',
        origin: 'https://media.example',
    };
    afterEach(() => {
        delete android.AndroidBridge;
        delete android.__ANDROID_BRIDGE_TOKEN__;
    });

    it('offers web engines outside Android and does not reselect the active engine', () => {
        const picker = new PlayerEngineSelection();
        const selected = signal<'videojs' | 'html5'>('videojs');
        const switchPlayer = jest.fn();
        connectWebPlayerEngineSelection(picker, {
            selected,
            switchPlayer,
            playback: () => playback,
            title: () => 'Movie',
        });
        expect(picker.options().map((option) => option.id)).toEqual([
            'videojs',
            'html5',
            'artplayer',
        ]);
        picker.select('videojs');
        picker.select('android');
        expect(switchPlayer).not.toHaveBeenCalled();
        picker.select('html5');
        expect(switchPlayer).toHaveBeenCalledWith('html5');
        selected.set('html5');
        expect(picker.selected()).toBe('html5');
    });

    it('opens Android Media3 with the current source and all request headers', () => {
        android.AndroidBridge = { play: jest.fn() };
        android.__ANDROID_BRIDGE_TOKEN__ = 'bridge-token';
        const picker = new PlayerEngineSelection();
        const switchPlayer = jest.fn();
        const current = signal(playback);
        connectWebPlayerEngineSelection(picker, {
            selected: () => 'videojs',
            switchPlayer,
            playback: current,
            title: () => 'Now playing',
        });
        expect(picker.options().at(-1)?.id).toBe('android');
        current.set({
            ...playback,
            streamUrl: 'https://media.example/next.m3u8',
        });
        picker.select('android');
        expect(android.AndroidBridge.play).toHaveBeenCalledWith(
            'https://media.example/next.m3u8',
            'Now playing',
            JSON.stringify({
                Authorization: 'example-token',
                'User-Agent': 'StreamDock',
                Referer: 'https://media.example/',
                Origin: 'https://media.example',
            }),
            'bridge-token'
        );
        expect(switchPlayer).not.toHaveBeenCalled();
    });

    it('does not send a native launch without its bridge token or for a non-network URL', () => {
        android.AndroidBridge = { play: jest.fn() };
        openAndroidPlayback(playback.streamUrl, 'Movie', playback);
        android.__ANDROID_BRIDGE_TOKEN__ = 'bridge-token';
        openAndroidPlayback('file:///movie.mp4', 'Movie', playback);
        expect(android.AndroidBridge.play).not.toHaveBeenCalled();
    });
});
