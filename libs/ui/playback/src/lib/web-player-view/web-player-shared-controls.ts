import { inject } from '@angular/core';
import { SettingsStore } from '@streamdock/services';
import { WEB_PLAYER_SHARED_CONTROLS_ENABLED } from '../player-controls';
import { androidPlaybackAvailable } from '../android-player-action/android-playback';

export function resolveWebPlayerSharedControls(): boolean {
    // The Android shell uses this dock for both web and native player selection.
    if (androidPlaybackAvailable()) return true;
    const storedValue = inject(SettingsStore).webPlayerSharedControls?.();
    return typeof storedValue === 'boolean'
        ? storedValue
        : WEB_PLAYER_SHARED_CONTROLS_ENABLED;
}
