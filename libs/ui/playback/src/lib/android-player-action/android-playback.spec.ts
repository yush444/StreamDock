import { openAndroidPlayback } from './android-playback';

describe('Android native position bridge', () => {
    const android = window as Window & {
        AndroidBridge?: { play: jest.Mock; playWithOptions: jest.Mock };
        __ANDROID_BRIDGE_TOKEN__?: string;
    };
    const url = 'https://media.example/movie.mp4';
    beforeEach(() => {
        android.AndroidBridge = { play: jest.fn(), playWithOptions: jest.fn() };
        android.__ANDROID_BRIDGE_TOKEN__ = 'token';
    });
    afterEach(() => {
        delete android.AndroidBridge;
        delete android.__ANDROID_BRIDGE_TOKEN__;
    });
    function launch(onProgress = jest.fn(), isLive = false) {
        openAndroidPlayback(url, 'Movie', null, {
            startTime: 115,
            isLive,
            onProgress,
        });
        const options = JSON.parse(
            android.AndroidBridge!.playWithOptions.mock.calls.at(-1)![3]
        );
        return { onProgress, options };
    }
    function send(session: string, patch: Record<string, unknown> = {}) {
        window.dispatchEvent(
            new CustomEvent('streamdock-native-progress', {
                detail: {
                    session,
                    url,
                    currentTime: 122,
                    duration: 600,
                    playing: true,
                    ...patch,
                },
            })
        );
    }
    it('passes resume seconds and accepts only finite reports for the active URL/session', () => {
        const { onProgress, options } = launch();
        expect(options).toEqual({
            session: expect.any(String),
            startTime: 115,
            isLive: false,
        });
        send('stale');
        send(options.session, { url: 'https://other.example/film.mp4' });
        send(options.session, { currentTime: Number.NaN });
        send(options.session, { duration: 0 });
        send(options.session, { currentTime: 700 });
        expect(onProgress).not.toHaveBeenCalled();
        send(options.session);
        expect(onProgress).toHaveBeenCalledWith({
            currentTime: 122,
            duration: 600,
            playing: true,
            final: false,
        });
    });
    it('retires a replaced session and consumes the closing report once', () => {
        const old = launch();
        const current = launch();
        send(old.options.session);
        expect(old.onProgress).not.toHaveBeenCalled();
        send(current.options.session, { final: true, playing: false });
        send(current.options.session);
        expect(current.onProgress).toHaveBeenCalledTimes(1);
        expect(current.onProgress.mock.calls[0][0].final).toBe(true);
    });
    it('does not record live streams or seek them to VOD timecodes', () => {
        const { onProgress, options } = launch(jest.fn(), true);
        expect(options.startTime).toBe(0);
        send(options.session);
        expect(onProgress).not.toHaveBeenCalled();
    });
});
