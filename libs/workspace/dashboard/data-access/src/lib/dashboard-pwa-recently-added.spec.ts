import type { PlaylistMeta } from '@streamdock/shared/interfaces';
import { loadPwaRecentlyAdded } from './dashboard-pwa-recently-added';

function playlist(
    id: string,
    overrides: Partial<PlaylistMeta> = {}
): PlaylistMeta {
    return {
        _id: id,
        title: `Source ${id}`,
        count: 0,
        autoRefresh: false,
        importDate: '2026-01-01T00:00:00Z',
        serverUrl: `https://${id}.example`,
        username: 'demo',
        password: 'secret',
        ...overrides,
    };
}

describe('loadPwaRecentlyAdded', () => {
    it('merges API and normalized movies/series by actual provider timestamps, not viewing history', async () => {
        const source = {
            getContent: jest
                .fn()
                .mockImplementation(
                    async (id: string, _credentials: unknown, type: string) => {
                        if (id === 'a' && type === 'movie')
                            return [
                                {
                                    stream_id: 1,
                                    name: 'Older movie',
                                    added: '1735689600',
                                    stream_icon: 'old.jpg',
                                    category_id: '1',
                                },
                                {
                                    stream_id: 2,
                                    name: 'Live row',
                                    type: 'live',
                                    added: '1790000000',
                                },
                            ];
                        if (id === 'a')
                            return [
                                {
                                    series_id: 1,
                                    name: 'New episodes',
                                    added: '1704067200',
                                    last_modified: '1767225600',
                                    cover: 'series.jpg',
                                    backdrop_path: ['backdrop.jpg'],
                                    category_id: 2,
                                },
                            ];
                        if (type === 'movie')
                            return [
                                {
                                    xtream_id: 10,
                                    title: 'Newest movie',
                                    type: 'movie',
                                    added: '2026-11-04T12:00:00Z',
                                    poster_url: 'movie.jpg',
                                    category_id: 3,
                                },
                            ];
                        return [
                            {
                                xtream_id: 11,
                                title: 'Midyear series',
                                type: 'series',
                                added: '1751328000000',
                                category_id: 4,
                            },
                        ];
                    }
                ),
        };
        const result = await loadPwaRecentlyAdded(
            source,
            [playlist('a'), playlist('b')],
            'all',
            3
        );
        expect(result.map((item) => item.title)).toEqual([
            'Newest movie',
            'New episodes',
            'Midyear series',
        ]);
        expect(result[0]).toMatchObject({
            playlist_id: 'b',
            type: 'movie',
            xtream_id: 10,
            category_id: 3,
            poster_url: 'movie.jpg',
            source: 'xtream',
            added_at: '2026-11-04T12:00:00.000Z',
        });
        expect(result[1]).toMatchObject({
            playlist_id: 'a',
            type: 'series',
            xtream_id: 1,
            category_id: 2,
            poster_url: 'series.jpg',
            backdrop_url: 'backdrop.jpg',
            added_at: '2026-01-01T00:00:00.000Z',
        });
        expect(result.map((item) => item.id)).toHaveLength(
            new Set(result.map((item) => item.id)).size
        );
        expect(JSON.stringify(result)).not.toContain('secret');
        expect(source.getContent).toHaveBeenCalledTimes(4);
    });

    it('keeps successful types/providers when another request fails', async () => {
        const source = {
            getContent: jest
                .fn()
                .mockImplementation(
                    async (id: string, _credentials: unknown, type: string) => {
                        if (id === 'failed' || type === 'series')
                            throw new Error('provider failed');
                        return [
                            {
                                stream_id: 7,
                                name: 'Still available',
                                added: '1767225600',
                                category_id: '1',
                            },
                        ];
                    }
                ),
        };
        const result = await loadPwaRecentlyAdded(
            source,
            [playlist('failed'), playlist('working')],
            'all',
            20
        );
        expect(result.map((item) => item.title)).toEqual(['Still available']);
        expect(result[0].playlist_id).toBe('working');
    });

    it('only fetches the requested movie or series kind and skips unsupported sources or missing credentials', async () => {
        const source = { getContent: jest.fn().mockResolvedValue([]) };
        const sources = [
            playlist('ok'),
            playlist('missing', { password: undefined }),
            playlist('m3u', { serverUrl: undefined }),
            playlist('stalker', { macAddress: 'mac' }),
        ];
        await loadPwaRecentlyAdded(source, sources, 'vod', 5);
        expect(source.getContent).toHaveBeenCalledTimes(1);
        expect(source.getContent.mock.calls[0][2]).toBe('movie');
        source.getContent.mockClear();
        await loadPwaRecentlyAdded(source, sources, 'series', 5);
        expect(source.getContent).toHaveBeenCalledTimes(1);
        expect(source.getContent.mock.calls[0][2]).toBe('series');
    });

    it('does not invent recency for missing/invalid dates or identities', async () => {
        const source = {
            getContent: jest.fn().mockResolvedValue([
                { stream_id: 1, name: 'No date' },
                { stream_id: 2, name: 'Bad date', added: 'not a date' },
                { stream_id: '', name: 'No identity', added: '1767225600' },
                { stream_id: 3, name: '', added: '1767225600' },
                {
                    stream_id: 4,
                    name: 'Out of range',
                    added: '999999999999999999999',
                },
            ]),
        };
        expect(
            await loadPwaRecentlyAdded(source, [playlist('a')], 'vod', 20)
        ).toEqual([]);
    });

    it('bounds the retained result, ignores duplicate identities and avoids requests for zero limit', async () => {
        const source = {
            getContent: jest.fn().mockResolvedValue([
                ...Array.from({ length: 250 }, (_, id) => ({
                    stream_id: id,
                    name: `Movie ${id}`,
                    added: String(1700000000 + id),
                })),
                { stream_id: 249, name: 'Duplicate', added: '1700000249' },
            ]),
        };
        const result = await loadPwaRecentlyAdded(
            source,
            [playlist('a')],
            'vod',
            100000
        );
        expect(result).toHaveLength(200);
        expect(result[0].xtream_id).toBe(249);
        expect(result[199].xtream_id).toBe(50);
        expect(new Set(result.map((item) => item.id)).size).toBe(200);
        source.getContent.mockClear();
        expect(
            await loadPwaRecentlyAdded(source, [playlist('a')], 'all', 0)
        ).toEqual([]);
        expect(source.getContent).not.toHaveBeenCalled();
    });

    it('limits concurrent catalogue reads to two providers / four requests', async () => {
        let active = 0;
        let maximum = 0;
        const source = {
            getContent: jest.fn().mockImplementation(async () => {
                active++;
                maximum = Math.max(maximum, active);
                await Promise.resolve();
                active--;
                return [];
            }),
        };
        await loadPwaRecentlyAdded(
            source,
            Array.from({ length: 8 }, (_, id) => playlist(`p${id}`)),
            'all',
            20
        );
        expect(source.getContent).toHaveBeenCalledTimes(16);
        expect(maximum).toBeLessThanOrEqual(4);
    });
});
