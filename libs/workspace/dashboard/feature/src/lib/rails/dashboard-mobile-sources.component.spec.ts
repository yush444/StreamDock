import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { signal } from '@angular/core';
import { PlaylistContextFacade } from '@streamdock/playlist/shared/util';
import { DashboardDataService } from '@streamdock/workspace/dashboard/data-access';
import { WORKSPACE_SHELL_ACTIONS } from '@streamdock/workspace/shell/util';
import { PlaylistMeta } from '@streamdock/shared/interfaces';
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
                    provide: PlaylistContextFacade,
                    useValue: { activePlaylist: () => undefined },
                },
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
        expect(
            fixture.nativeElement.querySelectorAll('.home-source-card--saved')
        ).toHaveLength(0);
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
            '.home-source-card--saved'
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
        expect(
            fixture.nativeElement.querySelectorAll('.home-source-card--saved')
        ).toHaveLength(0);
        expect(fixture.nativeElement.querySelector('button')).not.toBeNull();
    });

    it('opens the selected source search with a trimmed query', () => {
        const activeSource = {
            _id: 'two',
            serverUrl: 'https://private.example',
        } as PlaylistMeta;
        sources.set([{ _id: 'one' } as PlaylistMeta, activeSource]);
        jest.spyOn(
            TestBed.inject(PlaylistContextFacade),
            'activePlaylist'
        ).mockReturnValue(activeSource);
        const navigate = jest
            .spyOn(TestBed.inject(Router), 'navigate')
            .mockResolvedValue(true);
        fixture.detectChanges();
        const search = fixture.nativeElement.querySelector('input');
        search.value = ' demo film ';
        search.form.dispatchEvent(new Event('submit', { cancelable: true }));
        expect(navigate).toHaveBeenCalledWith(
            ['/workspace', 'xtreams', 'two', 'search'],
            { queryParams: { q: 'demo film' } }
        );
    });
});
