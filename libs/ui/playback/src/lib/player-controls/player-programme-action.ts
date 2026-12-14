import { InjectionToken, type Signal } from '@angular/core';

/** A live player host can expose its programme panel in player settings. */
export const PLAYER_PROGRAMME_ACTION = new InjectionToken<{
    readonly available: Signal<boolean>;
    readonly expanded: Signal<boolean>;
    toggle(): void;
}>('PLAYER_PROGRAMME_ACTION');
