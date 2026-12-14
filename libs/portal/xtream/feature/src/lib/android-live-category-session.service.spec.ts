import { AndroidLiveCategorySession } from './android-live-category-session.service';

describe('AndroidLiveCategorySession', () => {
    it('starts without a selected category and keeps playlists independent', () => {
        const session = new AndroidLiveCategorySession();
        expect(session.categoryFor('first')).toBeNull();
        session.remember('first', 12);
        session.remember('second', 34);
        expect(session.categoryFor('first')).toBe(12);
        expect(session.categoryFor('second')).toBe(34);
        expect(session.categoryFor('third')).toBeNull();
    });

    it('keeps a category across section resets but starts fresh in a new process scope', () => {
        const session = new AndroidLiveCategorySession();
        session.remember('first', 12);
        session.remember('first', null);
        expect(session.categoryFor('first')).toBe(12);
        expect(
            new AndroidLiveCategorySession().categoryFor('first')
        ).toBeNull();
        session.forget('first');
        expect(session.categoryFor('first')).toBeNull();
    });
});
