import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { PortalRailLink } from '@streamdock/portal/shared/util';

const sources = ['/workspace/sources'];
const tabs = [
    {
        key: 'live',
        sections: ['live', 'itv', 'all'],
        icon: 'live_tv',
        label: 'WORKSPACE.SHELL.RAIL_LIVE',
    },
    {
        key: 'movies',
        sections: ['vod'],
        icon: 'movie',
        label: 'WORKSPACE.SHELL.RAIL_MOVIES',
    },
    {
        key: 'series',
        sections: ['series'],
        icon: 'tv',
        label: 'WORKSPACE.SHELL.RAIL_SERIES',
    },
];

@Component({
    selector: 'app-workspace-phone-nav',
    imports: [
        MatIcon,
        MatMenuModule,
        RouterLink,
        RouterLinkActive,
        TranslatePipe,
    ],
    templateUrl: './workspace-phone-nav.component.html',
    styleUrl: './workspace-phone-nav.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspacePhoneNavComponent {
    readonly primary = input.required<PortalRailLink[]>();
    readonly workspace = input.required<PortalRailLink[]>();
    readonly secondary = input.required<PortalRailLink[]>();
    readonly destinations = computed(() =>
        tabs.map((tab) => {
            const link = this.primary().find(
                ({ section }) => section && tab.sections.includes(section)
            );
            return { ...tab, path: link?.path ?? sources, enabled: !!link };
        })
    );
    readonly moreLinks = computed(() => {
        const primaryPaths = new Set(
            this.destinations()
                .filter((tab) => tab.enabled)
                .map((tab) => tab.path.join('/'))
        );
        return [
            ...this.workspace(),
            ...this.primary(),
            ...this.secondary(),
        ].filter(
            (link) =>
                link.path[1] !== 'dashboard' &&
                !primaryPaths.has(link.path.join('/'))
        );
    });
}
