/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * An item that opens a tab for each subcategory of a category, as the tree draws it: one grey line under the item,
 * before what its panel holds, saying which category the tabs come from and how many it makes now. Nothing can be
 * dropped on that line, since the catalogue fills it in.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { testPage } from '../../test/editor-harness.tsx';
import type { Catalogue } from '../domain/catalogue-rows.ts';
import { groupLinesOf } from './group-lines.ts';
import { layoutTree, type TreeEntry } from './tree-layout.ts';

const descriptions = editorDescriptions();

const catalogue: Catalogue = {
    categories: [
        { id: 3, parentId: 2, level: 1, name: 'Bags', products: 12, active: true, ownName: false, tabEligible: true, included: true },
        { id: 4, parentId: 3, level: 2, name: 'Totes', products: 24, active: true, ownName: false, tabEligible: true, included: true },
        { id: 5, parentId: 3, level: 2, name: 'Satchels', products: 0, active: true, ownName: false, tabEligible: true, included: true },
        { id: 8, parentId: 2, level: 1, name: 'Sale', products: 22, active: true, ownName: false, tabEligible: true, included: true },
    ],
    pages: [],
};

const drawn = (entry: TreeEntry): string =>
    (entry.type === 'row' ? `row ${entry.part.id} ${String(entry.depth)}` : entry.type === 'auto' ? `auto ${entry.name} | ${entry.sub} ${String(entry.depth)}` : 'slot');

describe('an item that opens a tab for each subcategory', () => {
    const tree = (src: Record<string, string | number>) => treeOf(storedTree([
        { id: 'i_bags', k: 'item', t: { '*': 'Bags' }, link: { k: 'none' }, sub: 'tabs', src, kids: [{ id: 'col', k: 'col', w: 12, kids: [] }] },
    ]));
    const lines = groupLinesOf(testPage().translator, descriptions, catalogue, 'en');

    it('is followed by a line naming the category the tabs come from and how many it makes, before what its panel holds', () => {
        const entries = layoutTree(tree({ k: 'cat', id: 3 }), descriptions, null, new Set<string>(), lines);

        assert.deepEqual(entries.map(drawn), [
            'row i_bags 0',
            'auto editor.tree.tabs.of Bags %2 %3 | editor.tree.tabs.now 2 %2 %3 1',
            'row col 1',
        ]);
    });

    it('says the tabs are the top level of the catalogue when they are made from the store view’s root', () => {
        const entries = layoutTree(tree({ k: 'root' }), descriptions, null, new Set<string>(), lines);

        assert.deepEqual(entries.map(drawn)[1], 'auto editor.tree.tabs.top %1 %2 %3 | editor.tree.tabs.now 2 %2 %3 1');
    });

    it('can be closed while its panel holds nothing yet, which takes its line away', () => {
        const bare = treeOf(storedTree([{ id: 'i_bags', k: 'item', t: { '*': 'Bags' }, link: { k: 'none' }, sub: 'tabs', src: { k: 'cat', id: 3 } }]));
        const entries = layoutTree(bare, descriptions, null, new Set(['i_bags']), lines);

        assert.deepEqual(entries.map((entry) => (entry.type === 'row' ? [drawn(entry), entry.expanded] : [drawn(entry), null])), [['row i_bags 0', false]]);
    });
});
