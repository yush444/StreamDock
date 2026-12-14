import { Injectable, computed, signal } from '@angular/core';
import type { InlinePlaybackPlayer } from '@streamdock/playback/util';

export type PlayerEngineId = InlinePlaybackPlayer | 'android';
export interface PlayerEngineOption {
    readonly id: PlayerEngineId;
    readonly label: string;
}
interface PlayerEngineContext {
    readonly selected: () => InlinePlaybackPlayer | null;
    readonly options: readonly PlayerEngineOption[];
    readonly select: (id: PlayerEngineId) => void;
}

/** Scoped to one playback view so switching never affects another player. */
@Injectable()
export class PlayerEngineSelection {
    private readonly context = signal<PlayerEngineContext | null>(null);
    readonly options = computed(() => this.context()?.options ?? []);
    readonly selected = computed(() => this.context()?.selected() ?? null);
    readonly available = computed(() => this.options().length > 0);

    connect(context: PlayerEngineContext): void {
        this.context.set(context);
    }

    select(id: PlayerEngineId): void {
        if (
            id !== this.selected() &&
            this.options().some((option) => option.id === id)
        ) {
            this.context()?.select(id);
        }
    }
}
