/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The categories a setting offers: one a group, tabs or a block could be made from, so that a choice never leaves an
 * empty submenu, and always the one that is held.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Catalogue } from './catalogue-rows.ts';
import { categoryChoices, type CategoryUse } from './category-choices.ts';

const row = (id: number, parentId: number, more = {}) =>
    ({ id, parentId, level: 2, name: `Category ${String(id)}`, ownName: false, products: 1, active: true, tabEligible: true, ...more });
const CATALOGUE: Catalogue = {
    categories: [
        row(4, 2), row(41, 4),
        row(5, 2), row(51, 5, { tabEligible: false }),
        row(6, 2), row(61, 6, { active: false, tabEligible: false }),
    ],
    pages: [],
};

const offered = (use: CategoryUse, held: unknown = null): readonly (string | number)[] =>
    categoryChoices(CATALOGUE, use, held === null ? undefined : { k: 'cat', id: Number(held) })
        .map(({ reference }) => (reference['k'] === 'cat' ? Number(reference['id']) : String(reference['k'])));

describe('the categories a setting offers', () => {
    const rows: readonly (readonly [string, CategoryUse, readonly (string | number)[]])[] = [
        ['a group in a column: those with subcategories to list', 'group', [4, 5]],
        ['a group of the bar or a dropdown: the same, and the catalogue’s top level', 'barGroup', ['root', 4, 5]],
        ['tabs: those with a subcategory that makes a tab', 'tabs', [4]],
        ['the products of a block: every one', 'products', [4, 41, 5, 51, 6, 61]],
        ['links into a category’s page: every one that has a page', 'page', [4, 41, 5, 51, 6]],
    ];
    for (const [what, use, ids] of rows) {
        it(`are, for ${what}`, () => assert.deepEqual(offered(use), ids));
    }

    it('keep the one that is held, whatever it is by now', () => {
        assert.deepEqual(offered('group', 6), [4, 5, 6]);
    });
});
