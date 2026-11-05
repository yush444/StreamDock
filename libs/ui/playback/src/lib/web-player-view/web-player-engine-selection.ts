import type { InlinePlaybackPlayer } from '@iptvnator/playback/util';
import {
    androidPlaybackAvailable,
    openAndroidPlayback,
} from '../android-player-action/android-playback';
import type { PlayerEngineSelection } from '../player-controls/player-engine-selection';
import type { ResolvedPortalPlayback } from '@iptvnator/shared/interfaces';

export function connectWebPlayerEngineSelection(
    selection: PlayerEngineSelection,
    context: {
        selected: () => InlinePlaybackPlayer | null;
        switchPlayer: (id: InlinePlaybackPlayer) => void;
        playback: () => ResolvedPortalPlayback;
        title: () => string;
    }
): void {
    selection.connect({
        selected: context.selected,
        options: [
            { id: 'videojs', label: 'Video.js' },
            { id: 'html5', label: 'HTML5' },
            { id: 'artplayer', label: 'ArtPlayer' },
            ...(androidPlaybackAvailable()
                ? [{ id: 'android' as const, label: 'Android (Media3)' }]
                : []),
        ],
        select: (id) => {
            if (id === 'android') {
                const playback = context.playback();
                openAndroidPlayback(
                    playback.streamUrl,
                    context.title(),
                    playback
                );
            } else {
                context.switchPlayer(id);
            }
        },
    });
}
