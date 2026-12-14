import {
    afterNextRender,
    effect,
    ElementRef,
    inject,
    Injector,
    signal,
    untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { XtreamStore } from '@streamdock/portal/xtream/data-access';
import { LiveLayoutSidebarStateService } from '@streamdock/portal/shared/util';

/** Local channel filtering never changes the category or workspace query. */
export class AndroidLiveNavigation {
    private readonly store = inject(XtreamStore);
    private readonly router = inject(Router);
    private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
    private readonly injector = inject(Injector);
    private readonly panels = inject(LiveLayoutSidebarStateService);
    readonly searchOpen = signal(false);
    readonly searchTerm = signal('');
    readonly favoritesOnly = signal(false);

    constructor() {
        effect(() => {
            this.store.selectedCategoryId();
            untracked(() => {
                this.closeSearch(false);
                this.favoritesOnly.set(false);
            });
        });
    }

    toggleSearch(): void {
        if (this.searchOpen()) {
            this.closeSearch();
            return;
        }
        this.searchOpen.set(true);
        afterNextRender(
            () =>
                this.host.nativeElement
                    .querySelector<HTMLInputElement>(
                        '[data-test-id="live-channel-search-input"]'
                    )
                    ?.focus(),
            { injector: this.injector }
        );
    }

    closeSearch(restoreFocus = true): void {
        const wasOpen = this.searchOpen();
        this.searchOpen.set(false);
        this.searchTerm.set('');
        if (restoreFocus && wasOpen) {
            afterNextRender(
                () =>
                    this.host.nativeElement
                        .querySelector<HTMLButtonElement>(
                            '[data-test-id="live-channel-search-toggle"]'
                        )
                        ?.focus(),
                { injector: this.injector }
            );
        }
    }

    selectCategory(categoryId: string | number | undefined): void {
        const playlist = this.store.currentPlaylist();
        const id = Number(categoryId);
        if (!playlist || !Number.isFinite(id)) return;
        this.panels.hideCategories('portal');
        void this.router.navigate([
            '/workspace',
            'xtreams',
            playlist.id,
            'live',
            id,
        ]);
    }
}
