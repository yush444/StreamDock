import { ChannelActions } from '@streamdock/m3u-state';
import { Channel } from '@streamdock/shared/interfaces';

export function createM3uChannelPlaybackRequest(channel: Channel) {
    return ChannelActions.setActiveChannel({
        channel,
        startPlayback: true,
    });
}
