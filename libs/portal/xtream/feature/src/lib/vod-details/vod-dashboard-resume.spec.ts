import { TestBed } from '@angular/core/testing';
import { XtreamVodDetails } from '@streamdock/shared/interfaces';
import { VodDetailsRouteComponent } from './vod-details-route.component';
import {
    configureVodDetailsRouteTestBed,
    createVodDetailsRouteStubs,
    silenceRouteLogging,
} from './vod-details-route.harness';

describe('Android home movie resume handoff', () => {
    let restoreLogging: () => void;
    beforeEach(() => {
        restoreLogging = silenceRouteLogging();
    });
    afterEach(() => {
        window.history.replaceState({}, '');
        restoreLogging();
    });

    it.each([undefined, 'playlist-1'])(
        'waits for saved position (%s playlist tag) and consumes the request once',
        async (playlistId) => {
            const stubs = createVodDetailsRouteStubs();
            window.history.replaceState(
                {
                    streamdockResume: {
                        playlistId: 'playlist-1',
                        contentId: 650020,
                    },
                },
                ''
            );
            stubs.currentPlaylist.set({ id: 'playlist-1' });
            stubs.selectedItem.set({
                info: { name: 'Saved movie' },
                movie_data: {
                    stream_id: 650020,
                    name: 'Saved movie',
                    container_extension: 'mp4',
                },
            } as XtreamVodDetails);
            let resolvePosition!: (value: unknown) => void;
            stubs.getPlaybackPosition.mockReturnValueOnce(
                new Promise((resolve) => {
                    resolvePosition = resolve;
                })
            );
            stubs.isEmbeddedPlayer.mockReturnValue(true);
            await configureVodDetailsRouteTestBed(stubs);
            TestBed.overrideComponent(VodDetailsRouteComponent, {
                set: { template: '' },
            });
            const fixture = TestBed.createComponent(VodDetailsRouteComponent);
            fixture.detectChanges();
            expect(fixture.componentInstance.inlinePlayback()).toBeNull();
            resolvePosition({
                ...(playlistId ? { playlistId } : {}),
                contentXtreamId: 650020,
                contentType: 'vod',
                positionSeconds: 120,
                durationSeconds: 600,
            });
            await fixture.whenStable();
            fixture.detectChanges();
            await fixture.whenStable();
            expect(fixture.componentInstance.inlinePlayback()).toEqual(
                expect.objectContaining({
                    startTime: 120,
                    contentInfo: {
                        playlistId: 'playlist-1',
                        contentXtreamId: 650020,
                        contentType: 'vod',
                    },
                })
            );
            expect(window.history.state.streamdockResume).toBeUndefined();
            fixture.componentInstance.closeInlinePlayer();
            fixture.detectChanges();
            expect(fixture.componentInstance.inlinePlayback()).toBeNull();
            fixture.destroy();
        }
    );
});
