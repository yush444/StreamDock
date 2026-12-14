import type { UserDataStorage } from '@streamdock/services';
import { PwaXtreamBackupStorage } from '@streamdock/services/pwa-xtream-backup-storage';
import type { XtreamPendingRestoreState } from '@streamdock/shared/interfaces';

/** Load backup persistence only for a restore, sharing the initial import contract. */
export function restorePwaXtreamUserData(
    storage: UserDataStorage,
    playlistId: string,
    state: XtreamPendingRestoreState
): Promise<void> {
    return new PwaXtreamBackupStorage(storage).restore(playlistId, state);
}
