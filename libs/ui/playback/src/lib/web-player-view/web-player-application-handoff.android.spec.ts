import { WebPlayerApplicationHandoffCoordinator } from './web-player-application-handoff';
import { PlaybackRecoverySession } from './playback-recovery-session';
import type { ElectronStreamHeadersService } from './electron-stream-headers.service';
import { InlinePlaybackPlayer } from '@streamdock/playback/util';

describe('Android application handoff', () => {
    const android = window as Window & {
        AndroidBridge?: { registerStream: jest.Mock; releaseStream: jest.Mock };
        __ANDROID_BRIDGE_TOKEN__?: string;
    };
    afterEach(() => {
        delete android.AndroidBridge;
        delete android.__ANDROID_BRIDGE_TOKEN__;
    });

    it('changes engine URLs while retaining channel identity, format and original playback', () => {
        android.AndroidBridge = {
            registerStream: jest
                .fn()
                .mockReturnValue('http://127.0.0.1:1234/s/o/live.m3u8'),
            releaseStream: jest.fn(),
        };
        android.__ANDROID_BRIDGE_TOKEN__ = 'token';
        const recovery = new PlaybackRecoverySession();
        const headers = {
            apply: jest.fn().mockReturnValue(null),
            clear: jest.fn(),
        };
        const handoff = new WebPlayerApplicationHandoffCoordinator(
            headers as unknown as ElectronStreamHeadersService,
            recovery
        );
        const playback = {
            streamUrl: 'https://provider.test/live.m3u8',
            title: 'Channel',
        };
        const token = Symbol();
        const accept = jest.fn();
        handoff.apply(
            playback,
            true,
            0,
            recovery.beginPlayback(InlinePlaybackPlayer.VideoJs),
            token,
            () => token,
            accept
        );
        const applied = accept.mock.calls[0][0];
        expect(applied.channel.id).toBe(playback.streamUrl);
        expect(applied.channel.url).toBe('http://127.0.0.1:1234/s/o/live.m3u8');
        expect(applied.vjsOptions.sources).toEqual([
            { src: applied.channel.url, type: 'application/x-mpegURL' },
        ]);
        expect(playback.streamUrl).toBe('https://provider.test/live.m3u8');
        handoff.destroy();
        expect(android.AndroidBridge.releaseStream).toHaveBeenCalledWith(
            applied.channel.url,
            'token'
        );
    });

    it('reports transport startup failure to recovery without accepting an empty source', () => {
        android.AndroidBridge = {
            registerStream: jest.fn().mockReturnValue(''),
            releaseStream: jest.fn(),
        };
        android.__ANDROID_BRIDGE_TOKEN__ = 'token';
        const recovery = new PlaybackRecoverySession();
        const headers = {
            apply: jest.fn().mockReturnValue(null),
            clear: jest.fn(),
        };
        const failed = jest.fn();
        const handoff = new WebPlayerApplicationHandoffCoordinator(
            headers as unknown as ElectronStreamHeadersService,
            recovery,
            failed
        );
        const playback = {
            streamUrl: 'https://provider.test/live.ts',
            title: 'Channel',
        };
        const binding = recovery.beginPlayback(InlinePlaybackPlayer.Html5);
        const token = Symbol();
        const accept = jest.fn();
        handoff.apply(playback, true, 0, binding, token, () => token, accept);
        expect(accept).not.toHaveBeenCalled();
        expect(failed).toHaveBeenCalledWith(playback, binding);
    });
});
