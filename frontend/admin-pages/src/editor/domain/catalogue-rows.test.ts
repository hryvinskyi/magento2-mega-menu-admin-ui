/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The catalogue as a list a person adds from: each category named by the way down to it, each page by its title, and
 * each with the reference the menu holds to lead to it.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { catalogueRows, type Catalogue } from './catalogue-rows.ts';

const catalogue: Catalogue = {
    categories: [
        { id: 3, parentId: 2, level: 1, name: 'Bags', products: 0, active: true, ownName: false, tabEligible: true, included: true },
        { id: 6, parentId: 2, level: 1, name: 'Sale', products: 11, active: true, ownName: false, tabEligible: true, included: true },
        { id: 4, parentId: 3, level: 2, name: 'Satchels', products: 20, active: true, ownName: false, tabEligible: true, included: true },
        { id: 5, parentId: 4, level: 3, name: 'Small', products: 4, active: false, ownName: false, tabEligible: false, included: true },
    ],
    pages: [{ identifier: 'about-us', title: 'About us', active: true }],
};

describe('the categories of the catalogue', () => {
    const { categories } = catalogueRows(catalogue);

    it('stand each under the category that holds it, those of one category in the order the catalogue lists them in', () => {
        assert.deepEqual(categories.map((row) => row.reference), [
            { k: 'cat', id: 3 },
            { k: 'cat', id: 4 },
            { k: 'cat', id: 5 },
            { k: 'cat', id: 6 },
        ]);
    });

    it('are named by the way down to them, so two of one name are told apart', () => {
        assert.deepEqual(categories.map((row) => row.label), ['Bags', 'Bags › Satchels', 'Bags › Satchels › Small', 'Sale']);
    });

    it('are set in under the category above them in a list to choose from', () => {
        assert.deepEqual(categories.map((row) => row.nested), ['Bags', '\u2003Satchels', '\u2003\u2003Small', 'Sale']);
    });

    it('say how many products they list and whether they are switched on', () => {
        assert.deepEqual(categories.map((row) => [row.products, row.active]), [[0, true], [20, true], [4, false], [11, true]]);
    });

    it('are named by their own name when the category above them is not in the list', () => {
        const orphan = catalogueRows({ categories: [{ id: 9, parentId: 77, level: 2, name: 'Lost', products: 1, active: true, ownName: false, tabEligible: true, included: true }], pages: [] });

        assert.deepEqual(orphan.categories.map((row) => row.label), ['Lost']);
    });
});

describe('the pages of the catalogue', () => {
    it('are named by their title and led to by their identifier', () => {
        const { pages } = catalogueRows(catalogue);

        assert.deepEqual(pages.map((row) => [row.label, row.reference, row.identifier, row.active]), [
            ['About us', { k: 'cms', id: 'about-us' }, 'about-us', true],
        ]);
    });
});
