import type { IXtreamDataSource } from '@streamdock/portal/xtream/data-access';
import type {
    PlaylistMeta,
    PortalAddedItem,
} from '@streamdock/shared/interfaces';

type AddedKind = 'all' | 'vod' | 'series';
type ContentKind = 'movie' | 'series';
interface Candidate {
    readonly item: PortalAddedItem;
    readonly timestamp: number;
}

const MAX_RECENT_ITEMS = 200;

/** API/session-cache path for clients that do not own the Electron catalog DB. */
export async function loadPwaRecentlyAdded(
    source: Pick<IXtreamDataSource, 'getContent'>,
    playlists: readonly PlaylistMeta[],
    kind: AddedKind,
    limit: number
): Promise<PortalAddedItem[]> {
    const count = Number.isFinite(limit)
        ? Math.min(MAX_RECENT_ITEMS, Math.max(0, Math.floor(limit)))
        : 0;
    if (count === 0) return [];

    const types: readonly ContentKind[] =
        kind === 'all'
            ? ['movie', 'series']
            : kind === 'vod'
              ? ['movie']
              : ['series'];
    const eligible = playlists.filter(
        (playlist) =>
            !playlist.macAddress &&
            playlist.serverUrl &&
            playlist.username &&
            playlist.password
    );
    const newest: Candidate[] = [];
    const compare = (a: Candidate, b: Candidate): number =>
        b.timestamp - a.timestamp ||
        String(a.item.id).localeCompare(String(b.item.id));

    const retain = (candidate: Candidate): void => {
        const duplicate = newest.findIndex(
            (row) => row.item.id === candidate.item.id
        );
        if (duplicate !== -1) {
            if (newest[duplicate].timestamp >= candidate.timestamp) return;
            newest.splice(duplicate, 1);
        }
        if (
            newest.length === count &&
            compare(candidate, newest[count - 1]) >= 0
        )
            return;
        newest.push(candidate);
        newest.sort(compare);
        if (newest.length > count) newest.pop();
    };

    // At most two providers / four catalog requests at once. A failed type or
    // provider must not discard the other results, and the retained set is bounded.
    for (let offset = 0; offset < eligible.length; offset += 2) {
        await Promise.all(
            eligible.slice(offset, offset + 2).map(async (playlist) => {
                const credentials = {
                    serverUrl: playlist.serverUrl!,
                    username: playlist.username!,
                    password: playlist.password!,
                    userAgent: playlist.userAgent?.trim() || undefined,
                };
                await Promise.all(
                    types.map(async (type) => {
                        try {
                            const rows = await source.getContent(
                                playlist._id,
                                credentials,
                                type
                            );
                            for (const row of rows) {
                                const candidate = mapCandidate(
                                    row as unknown as Record<string, unknown>,
                                    playlist,
                                    type
                                );
                                if (candidate) retain(candidate);
                            }
                        } catch {
                            // Provider transport owns redacted diagnostics. Keep other sources usable.
                        }
                    })
                );
            })
        );
    }
    return newest.map((candidate) => candidate.item);
}

function mapCandidate(
    row: Record<string, unknown>,
    playlist: PlaylistMeta,
    type: ContentKind
): Candidate | null {
    const declaredType = row['type'] ?? row['stream_type'];
    if (declaredType && declaredType !== type) return null;
    const rawId =
        row['xtream_id'] ??
        (type === 'series' ? row['series_id'] : row['stream_id']) ??
        row['id'];
    const id =
        typeof rawId === 'number' ||
        (typeof rawId === 'string' && rawId.trim() !== '')
            ? Number(rawId)
            : NaN;
    const title = text(row['title']) || text(row['name']);
    const timestamp = firstTimestamp(
        type === 'series'
            ? [row['last_modified'], row['added'], row['added_at']]
            : [row['added'], row['added_at'], row['last_modified']]
    );
    // Missing recency is not evidence that a title was recently added.
    if (!Number.isSafeInteger(id) || id < 0 || !title || !timestamp)
        return null;
    const category = row['category_id'];
    const backdrop =
        row['backdrop_url'] ??
        (Array.isArray(row['backdrop_path'])
            ? row['backdrop_path'][0]
            : undefined);
    return {
        timestamp,
        item: {
            id: `added:${playlist._id}:${type}:${id}`,
            title,
            type,
            playlist_id: playlist._id,
            playlist_name: playlist.title || playlist.filename || 'Xtream',
            category_id:
                typeof category === 'number' || typeof category === 'string'
                    ? category
                    : '',
            xtream_id: id,
            poster_url:
                text(row['poster_url']) ||
                text(row['stream_icon']) ||
                text(row['cover']),
            backdrop_url: text(backdrop) || undefined,
            added_at: new Date(timestamp).toISOString(),
            source: 'xtream',
        },
    };
}

function text(value: unknown): string {
    return typeof value === 'string' ? value.trim() : '';
}

function firstTimestamp(values: readonly unknown[]): number {
    for (const value of values) {
        const raw = typeof value === 'string' ? value.trim() : value;
        if (raw === '' || raw === null || raw === undefined) continue;
        const numeric =
            typeof raw === 'number'
                ? raw
                : /^\d+(?:\.\d+)?$/.test(String(raw))
                  ? Number(raw)
                  : NaN;
        const timestamp = Number.isFinite(numeric)
            ? numeric < 100_000_000_000
                ? numeric * 1000
                : numeric
            : typeof raw === 'string'
              ? Date.parse(raw)
              : NaN;
        if (timestamp > 0 && Number.isFinite(new Date(timestamp).getTime()))
            return timestamp;
    }
    return 0;
}
