import { Injectable } from '@angular/core';
import { TmdbApiClient } from '@streamdock/shared/tmdb';
export { TmdbApiError, isTmdbNotFound } from '@streamdock/shared/tmdb';

@Injectable({ providedIn: 'root' })
export class TmdbApiService extends TmdbApiClient {
    constructor() {
        super();
    }
}
