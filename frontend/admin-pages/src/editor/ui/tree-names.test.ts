/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a row of the tree and a sentence about it call a part: its title, else the name of what it leads to, else what
 * its kind is called, else the kind's own code when the shop describes no such kind.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions } from '../../test/editor-fixtures.ts';
import { linkedIn } from '../domain/linked-things.ts';
import type { Part } from '../domain/tree.ts';
import { partName } from './tree-layout.ts';

const descriptions = editorDescriptions();

const linked = linkedIn([
    { storeId: 1, reference: { k: 'cat', id: 11 }, name: 'Bags', address: null, products: 92 },
], [1]);

const part = (kind: string, values: Part['values']): Part => ({ id: 'p', kind, values, children: [], listsChildren: false });

describe('what a part is called', () => {
    it('is its title when it has one', () => {
        assert.equal(partName(descriptions, part('item', { t: { '*': 'Bags' } })), 'Bags');
    });

    it('is the name of what it leads to when it has none', () => {
        assert.deepEqual(
            [part('item', { t: {}, link: { k: 'cat', id: 11 } }), part('item', { link: { k: 'cat', id: 11 } })]
                .map((untitled) => partName(descriptions, untitled, linked)),
            ['Bags', 'Bags']
        );
    });

    it('is never the name of something it shows without leading to it', () => {
        assert.equal(partName(descriptions, part('item', { t: {}, link: { k: 'none' }, src: { k: 'cat', id: 11 } }), linked), 'item');
    });

    it('is never the name of the category a block\'s products come from, which its heading does not stand in for', () => {
        assert.equal(partName(descriptions, part('products', { t: {}, cat: { k: 'cat', id: 11 } }), linked), 'products');
    });

    it('is what its kind is called when it has none', () => {
        assert.equal(partName(descriptions, part('item', { t: {} })), 'item');
    });

    it('is the code of its kind when the shop describes no such kind', () => {
        assert.equal(partName(descriptions, part('stars', {})), 'stars');
    });
});
