/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { editorDescriptions } from '../../test/editor-fixtures.ts';
import { inspectedGroup } from './group-inspection.ts';
import type { StoredObject } from './stored-values.ts';
import type { Part } from './tree.ts';

const category = (id: number, parentId: number, level: number, name: string) => ({
    id, parentId, level, name, products: 1, active: true, ownName: false, tabEligible: true,
});
const catalogue = {
    categories: [
        category(3, 2, 1, 'Bags'),
        category(4, 3, 2, 'Totes'),
        category(5, 4, 3, 'Canvas'),
        category(6, 3, 2, 'Cases'),
        category(7, 2, 1, 'Shoes'),
    ],
    pages: [],
};

function inspect(root: StoredObject, excluded: number, reason: string) {
    const group: Part = {
        id: 'group', kind: 'cats', children: [], listsChildren: false,
        values: { root, hideEmpty: true, max: 1, ov: [{ cat: { k: 'cat', id: 6 }, t: { '*': 'Shared', trade: 'Bulk' } }] },
    };

    return inspectedGroup(editorDescriptions(), [group], group, catalogue, root, 'trade', new Map([[excluded, reason]]));
}

it('keeps children of an excluded parent out of the store root limit', () => {
    const { entries, included } = inspect({ k: 'root' }, 3, 'notInMenus');

    assert.deepEqual(included.map(entry => entry.title), ['Shoes']);
    assert.deepEqual(entries.map(entry => [entry.title, entry.reason]), [['Bags', 'notInMenus'], ['Shoes', '']]);
});

it('applies server exclusions before the nested group limit and keeps the store title of the next child', () => {
    const { entries, included } = inspect({ k: 'cat', id: 3 }, 4, 'nothingToBuy');

    assert.deepEqual(included.map(entry => entry.title), ['Bulk']);
    assert.deepEqual(entries.map(entry => [entry.title, entry.reason]), [['Totes', 'nothingToBuy'], ['Bulk', '']]);
});
