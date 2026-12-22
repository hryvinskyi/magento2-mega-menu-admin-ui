/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The visit the preview is drawn for: which customer group, which page and which day, what it starts as, when it
 * counts as changed from that start, and which typed days it believes.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    differsFromStart,
    HOME_PAGE,
    onOfferedPage,
    startingView,
    viewKey,
    withDay,
    type ViewAs,
} from './view-as.ts';

const TODAY = '2026-12-10';

const GUESTS = 0;
const WHOLESALE = 2;

describe('the visit the preview starts as', () => {
    it('is the default customer group on the home page on the store’s own today', () => {
        assert.deepEqual(startingView(GUESTS), { groupId: GUESTS, page: HOME_PAGE, day: null });
    });
});

describe('whether the visit differs from the start', () => {
    const start = startingView(GUESTS);
    const rows: readonly (readonly [string, ViewAs, boolean])[] = [
        ['the start itself', start, false],
        ['another customer group', { ...start, groupId: WHOLESALE }, true],
        ['another page', { ...start, page: 'cart' }, true],
        ['another day', { ...start, day: '2026-12-11' }, true],
        ['a day that is the store’s today', { ...start, day: TODAY }, false],
    ];

    for (const [what, view, differs] of rows) {
        it(`${differs ? 'differs for' : 'does not differ for'} ${what}`, () => {
            assert.equal(differsFromStart(view, start, TODAY), differs);
        });
    }
});

describe('a day typed into the day field', () => {
    const view = startingView(GUESTS);

    it('is taken when it is a full, real date', () => {
        assert.equal(withDay(view, '2026-12-27', TODAY).day, '2026-12-27');
    });

    it('is the store’s own today again when it names today', () => {
        assert.equal(withDay({ ...view, day: '2026-12-27' }, TODAY, TODAY).day, null);
    });

    const refused: readonly (readonly [string, string])[] = [
        ['a day half typed', '2026-12'],
        ['a day that is not in the month', '2026-02-30'],
    ];

    for (const [what, typed] of refused) {
        it(`leaves the day as it was for ${what}`, () => {
            const before = { ...view, day: '2026-12-27' };

            assert.deepEqual(withDay(before, typed, TODAY), before);
        });
    }
});

describe('the page of a visit', () => {
    const offered = ['home', 'cart'];

    it('is kept while the store view still lists it', () => {
        assert.deepEqual(onOfferedPage({ ...startingView(GUESTS), page: 'cart' }, offered).page, 'cart');
    });

    it('goes back to the home page when the store view does not list it', () => {
        assert.deepEqual(onOfferedPage({ ...startingView(GUESTS), page: 'cat:9' }, offered).page, HOME_PAGE);
    });
});

describe('the key of a visit', () => {
    const view = startingView(GUESTS);

    it('is the same for the store’s today whether it is said or implied, so the same visit is asked for once', () => {
        assert.equal(viewKey(1, view, TODAY), viewKey(1, { ...view, day: TODAY }, TODAY));
    });

    it('differs for each of the store view, the group, the page and the day', () => {
        const keys = new Set([
            viewKey(1, view, TODAY),
            viewKey(2, view, TODAY),
            viewKey(1, { ...view, groupId: WHOLESALE }, TODAY),
            viewKey(1, { ...view, page: 'cart' }, TODAY),
            viewKey(1, { ...view, day: '2026-12-11' }, TODAY),
        ]);

        assert.equal(keys.size, 5);
    });
});
