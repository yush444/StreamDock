import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { SourceTileComponent } from '@iptvnator/playlist/shared/ui';
import { DashboardDataService } from '@iptvnator/workspace/dashboard/data-access';
import { WORKSPACE_SHELL_ACTIONS } from '@iptvnator/workspace/shell/util';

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
}
