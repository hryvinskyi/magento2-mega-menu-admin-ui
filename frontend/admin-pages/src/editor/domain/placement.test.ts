/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where a menu is shown: its place and the store views it serves, read from what the server sent, and compared as a
 * set, since the order store views were switched on in changes nothing about where the menu is.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parsePlacement, samePlacement, withPlace, withStoreView, type Placement } from './placement.ts';

const placed = (place: 'header' | 'manual', storeIds: readonly number[]): Placement => ({ place, storeIds });

describe('reading a placement', () => {
    it('takes the place and the store views as the server sent them', () => {
        assert.deepEqual(
            parsePlacement({ place: 'manual', storeIds: [2, 1] }, 'placement'),
            { ok: true, placement: { place: 'manual', storeIds: [2, 1] } },
        );
    });

    const refused: readonly (readonly [string, unknown, string])[] = [
        ['a place the menu cannot have', { place: 'footer', storeIds: [] }, 'placement.place'],
        ['store views that are no list', { place: 'header', storeIds: 1 }, 'placement.storeIds'],
        ['a store view that is no whole number', { place: 'header', storeIds: [1, 'de'] }, 'placement.storeIds[1]'],
        ['no object at all', [], 'placement'],
    ];

    for (const [what, value, path] of refused) {
        it(`refuses ${what}, naming where it stands`, () => {
            assert.deepEqual(parsePlacement(value, 'placement'), { ok: false, path });
        });
    }
});

describe('two placements', () => {
    it('are the same whatever order their store views come in', () => {
        assert.equal(samePlacement(placed('header', [1, 2]), placed('header', [2, 1])), true);
    });

    it('differ by their place', () => {
        assert.equal(samePlacement(placed('header', [1]), placed('manual', [1])), false);
    });

    it('differ by a store view one of them serves and the other does not', () => {
        assert.equal(samePlacement(placed('header', [1, 2]), placed('header', [1])), false);
    });
});

describe('changing a placement', () => {
    it('serves a store view switched on once, and in the shop’s order', () => {
        const on = withStoreView(withStoreView(placed('header', [3]), 1, true), 1, true);

        assert.deepEqual(on.storeIds, [1, 3]);
    });

    it('stops serving a store view switched off, keeping the others', () => {
        assert.deepEqual(withStoreView(placed('header', [1, 2, 3]), 2, false).storeIds, [1, 3]);
    });

    it('moves the menu to another place, keeping its store views', () => {
        assert.deepEqual(withPlace(placed('header', [1, 2]), 'manual'), placed('manual', [1, 2]));
    });
});
