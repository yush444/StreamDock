import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { signal } from '@angular/core';
import { DashboardDataService } from '@iptvnator/workspace/dashboard/data-access';
import { WORKSPACE_SHELL_ACTIONS } from '@iptvnator/workspace/shell/util';
import { PlaylistMeta } from '@iptvnator/shared/interfaces';
import { DashboardMobileSourcesComponent } from './dashboard-mobile-sources.component';

describe('DashboardMobileSourcesComponent', () => {
    let fixture: ComponentFixture<DashboardMobileSourcesComponent>;
    const sources = signal<PlaylistMeta[]>([]);
    const openAddPlaylistDialog = jest.fn();

    beforeEach(async () => {
        sources.set([]);
        openAddPlaylistDialog.mockClear();
        await TestBed.configureTestingModule({
            imports: [
                DashboardMobileSourcesComponent,
                TranslateModule.forRoot(),
            ],
            providers: [
                provideRouter([]),
                {
                    provide: DashboardDataService,
                    useValue: {
                        playlists: sources,
                        getPlaylistLink: (source: PlaylistMeta) => [
                            '/workspace',
                            'xtreams',
                            source._id,
                            'vod',
                        ],
                        getPlaylistProvider: () => 'Xtream',
                    },
                },
                {
                    provide: WORKSPACE_SHELL_ACTIONS,
                    useValue: { openAddPlaylistDialog },
                },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(DashboardMobileSourcesComponent);
    });

    it('always offers adding a source, including an empty first launch', () => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelectorAll('a').length).toBe(0);
        fixture.nativeElement
            .querySelector('[data-test-id="android-home-add-source"]')
            .click();
        expect(openAddPlaylistDialog).toHaveBeenCalledTimes(1);
    });

    it('shows every playlist with a working route and no credential text', () => {
        sources.set([
            {
                _id: 'one',
                title: 'Birinci',
                serverUrl: 'https://private.example',
                username: 'private-user',
                password: 'private-password',
            },
            {
                _id: 'two',
                title: 'Ikinci',
                serverUrl: 'https://private.example',
            },
        ] as PlaylistMeta[]);
        fixture.detectChanges();
        const links = fixture.nativeElement.querySelectorAll(
            'a'
        ) as NodeListOf<HTMLAnchorElement>;
        expect(links.length).toBe(2);
        expect(links[0].getAttribute('href')).toBe(
            '/workspace/xtreams/one/vod'
        );
        expect(links[1].textContent).toContain('Ikinci');
        expect(fixture.nativeElement.textContent).not.toContain('private-user');
        expect(fixture.nativeElement.textContent).not.toContain(
            'private-password'
        );
        sources.set([]);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelectorAll('a').length).toBe(0);
        expect(fixture.nativeElement.querySelector('button')).not.toBeNull();
    });
});
