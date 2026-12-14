import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { SourceTileComponent } from '@streamdock/playlist/shared/ui';
import { PlaylistContextFacade } from '@streamdock/playlist/shared/util';
import { DashboardDataService } from '@streamdock/workspace/dashboard/data-access';
import { WORKSPACE_SHELL_ACTIONS } from '@streamdock/workspace/shell/util';

/** The native home always offers sources, even before any viewing history exists. */
@Component({
    selector: 'lib-dashboard-mobile-sources',
    imports: [RouterLink, MatIcon, TranslatePipe, SourceTileComponent],
    templateUrl: './dashboard-mobile-sources.component.html',
    styleUrl: './dashboard-mobile-sources.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardMobileSourcesComponent {
    readonly data = inject(DashboardDataService);
    readonly actions = inject(WORKSPACE_SHELL_ACTIONS);
    private readonly router = inject(Router);
    private readonly playlistContext = inject(PlaylistContextFacade, {
        optional: true,
    });

    search(event: Event, value: string): void {
        event.preventDefault();
        const q = value.trim();
        if (!q) return;

        const playlists = this.data.playlists();
        const activeId = this.playlistContext?.activePlaylist()?._id;
        const source =
            playlists.find((playlist) => playlist._id === activeId) ??
            playlists[0];
        if (!source) {
            this.actions.openAddPlaylistDialog();
            return;
        }

        const path = source.serverUrl
            ? ['/workspace', 'xtreams', source._id, 'search']
            : source.macAddress
              ? ['/workspace', 'stalker', source._id, 'search']
              : ['/workspace', 'playlists', source._id, 'all'];
        void this.router.navigate(path, { queryParams: { q } });
    }
}
