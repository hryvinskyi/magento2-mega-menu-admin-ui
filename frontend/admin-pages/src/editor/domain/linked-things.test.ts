/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a reference of the draft links to, as the screen names it: in the store view it looks at, else in the first of
 * the others that names it; one reference is the same thing whatever order its members were written in.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { linkedIn, type KnownThing } from './linked-things.ts';

const ENGLISH = 1;
const TRADE = 2;

const bags = (storeId: number, name: string): KnownThing => ({
    storeId,
    reference: { k: 'cat', id: 11 },
    name,
    address: `https://shop.test/${storeId}/bags.html`,
    products: 92,
});

const known: readonly KnownThing[] = [
    bags(ENGLISH, 'Bags'),
    bags(TRADE, 'Bulk bags'),
    { storeId: ENGLISH, reference: { k: 'cms', id: 'about-us' }, name: 'About us', address: null, products: null },
];

describe('what a reference links to', () => {
    it('is named as the store view the screen looks at names it', () => {
        assert.equal(linkedIn(known, [TRADE, ENGLISH])({ k: 'cat', id: 11 })?.name, 'Bulk bags');
    });

    it('is named by the next store view when the one looked at has no name for it', () => {
        assert.equal(linkedIn(known, [TRADE, ENGLISH])({ k: 'cms', id: 'about-us' })?.name, 'About us');
    });

    it('is the same thing whatever order the reference holds its members in', () => {
        assert.deepEqual(linkedIn(known, [ENGLISH])({ id: 11, k: 'cat' }), {
            name: 'Bags',
            address: 'https://shop.test/1/bags.html',
            products: 92,
        });
    });

    it('is nothing for a reference no store view names, and for a value that is no reference', () => {
        const things = linkedIn(known, [ENGLISH, TRADE]);

        assert.deepEqual([things({ k: 'cat', id: 12 }), things('cat'), things(undefined)], [null, null, null]);
    });
});
