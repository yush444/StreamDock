import { AndroidStreamTransport } from './android-stream-transport';

describe('AndroidStreamTransport', () => {
    const android = window as Window & {
        AndroidBridge?: { registerStream: jest.Mock; releaseStream: jest.Mock };
        __ANDROID_BRIDGE_TOKEN__?: string;
    };
    afterEach(() => {
        delete android.AndroidBridge;
        delete android.__ANDROID_BRIDGE_TOKEN__;
    });

    it('preserves ordinary browser sources', () => {
        const transport = new AndroidStreamTransport();
        expect(
            transport.apply({
                streamUrl: 'https://provider.test/live.m3u8',
                title: 'Live',
            })
        ).toBe('https://provider.test/live.m3u8');
    });

    it('scopes headers and releases previous and destroyed streams', () => {
        const first = 'http://127.0.0.1:1234/first/live.m3u8';
        const second = 'http://127.0.0.1:1234/second/movie.mp4';
        const registerStream = jest
            .fn()
            .mockReturnValueOnce(first)
            .mockReturnValueOnce(second);
        const releaseStream = jest.fn();
        android.AndroidBridge = { registerStream, releaseStream };
        android.__ANDROID_BRIDGE_TOKEN__ = 'capability';
        const transport = new AndroidStreamTransport();
        const playback = {
            streamUrl: 'https://provider.test/live.m3u8',
            title: 'Live',
            headers: { 'user-agent': 'old', Cookie: 'session=test' },
            userAgent: 'new',
        };
        expect(transport.apply(playback)).toBe(first);
        expect(registerStream).toHaveBeenCalledWith(
            playback.streamUrl,
            JSON.stringify({ Cookie: 'session=test', 'User-Agent': 'new' }),
            'capability'
        );
        expect(playback.streamUrl).toBe('https://provider.test/live.m3u8');
        expect(
            transport.apply({
                streamUrl: 'https://provider.test/movie.mp4',
                title: 'Movie',
            })
        ).toBe(second);
        expect(releaseStream).toHaveBeenCalledWith(first, 'capability');
        transport.release();
        transport.release();
        expect(releaseStream.mock.calls).toEqual([
            [first, 'capability'],
            [second, 'capability'],
        ]);
    });

    it('does not silently bypass a failed native transport', () => {
        android.AndroidBridge = {
            registerStream: jest.fn().mockReturnValue(''),
            releaseStream: jest.fn(),
        };
        android.__ANDROID_BRIDGE_TOKEN__ = 'capability';
        expect(() =>
            new AndroidStreamTransport().apply({
                streamUrl: 'https://provider.test/live.ts',
                title: 'Live',
            })
        ).toThrow('Android stream transport unavailable');
    });
});
