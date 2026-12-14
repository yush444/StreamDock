import { Injectable } from '@angular/core';

/** Process/WebView-session memory only: a cold app starts at categories. */
@Injectable({ providedIn: 'root' })
export class AndroidLiveCategorySession {
    private readonly categories = new Map<string, number>();

    remember(playlistId: string | null, categoryId: number | null): void {
        if (playlistId && categoryId !== null && Number.isFinite(categoryId)) {
            this.categories.set(playlistId, categoryId);
        }
    }

    categoryFor(playlistId: string | null): number | null {
        return playlistId ? (this.categories.get(playlistId) ?? null) : null;
    }

    forget(playlistId: string): void {
        this.categories.delete(playlistId);
    }
}
