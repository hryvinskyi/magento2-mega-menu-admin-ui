/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The category an item's tabs are made from: an item that opens a tab for each subcategory of a category says which
 * category that is, and the catalogue says how many tabs that makes now.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import type { Catalogue } from './catalogue-rows.ts';
import type { StoredValue } from './stored-values.ts';
import { tabsOf } from './tab-source.ts';
import type { Part } from './tree.ts';

const descriptions = editorDescriptions();

const catalogue: Catalogue = {
    categories: [
        { id: 3, parentId: 2, level: 1, name: 'Bags', products: 12, active: true, ownName: false, tabEligible: true, included: true },
        { id: 4, parentId: 3, level: 2, name: 'Totes', products: 24, active: true, ownName: false, tabEligible: false, included: true },
        { id: 5, parentId: 3, level: 2, name: 'Satchels', products: 0, active: true, ownName: false, tabEligible: true, included: false },
        { id: 6, parentId: 3, level: 2, name: 'Backpacks', products: 13, active: false, ownName: false, tabEligible: false, included: true },
        { id: 8, parentId: 2, level: 1, name: 'Sale', products: 22, active: true, ownName: false, tabEligible: true, included: true },
    ],
    pages: [],
};

const itemOf = (values: Record<string, StoredValue>): Part => {
    const part = treeOf(storedTree([{ id: 'i', k: 'item', t: { '*': 'Shop' }, link: { k: 'none' }, ...values }])).parts[0];
    assert.ok(part !== undefined);

    return part;
};

describe('the tabs an item opens', () => {
    it('count stocked branches independently of product counts and automatic menu inclusion', () => {
        assert.deepEqual(tabsOf(descriptions, catalogue, itemOf({ sub: 'tabs', src: { k: 'cat', id: 3 } })), {
            kind: 'category',
            name: 'Bags',
            count: 1,
        });
    });

    it('never treats an unresolved source as the catalogue root', () => {
        assert.deepEqual(tabsOf(descriptions, catalogue, itemOf({ sub: 'tabs' })), { kind: 'top', count: 0 });
    });

    it('are one for each category of the top level when they are made from the store view’s root', () => {
        assert.deepEqual(tabsOf(descriptions, catalogue, itemOf({ sub: 'tabs', src: { k: 'root' } })), { kind: 'top', count: 2 });
    });

    it('are none, under the category’s number, when the store view’s catalogue has no such category', () => {
        assert.deepEqual(tabsOf(descriptions, catalogue, itemOf({ sub: 'tabs', src: { k: 'cat', id: 99 } })), {
            kind: 'category',
            name: '99',
            count: 0,
        });
    });

    it('are nothing at all for an item that opens anything else', () => {
        assert.equal(tabsOf(descriptions, catalogue, itemOf({ sub: 'mega', src: { k: 'cat', id: 3 } })), null);
    });
});
