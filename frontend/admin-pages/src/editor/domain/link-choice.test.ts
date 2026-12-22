/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a part becomes when a person says what sort of thing it is to lead to: a menu that works at once, never a part
 * with a name or a target gone missing.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import type { Catalogue } from './catalogue-rows.ts';
import type { Descriptions } from './kind-descriptions.ts';
import { linkChoice } from './link-choice.ts';
import type { StoredObject } from './stored-values.ts';
import { locate, type Part } from './tree.ts';

const descriptions: Descriptions = editorDescriptions();

const category = (id: number, active = true) =>
    ({ id, parentId: 2, level: 2, name: `Category ${String(id)}`, ownName: false, products: 1, active });
const CATALOGUE: Catalogue = {
    categories: [category(3, false), category(4), category(5), category(6)],
    pages: [
        { identifier: 'gone', title: 'Gone', active: false },
        { identifier: 'about', title: 'About us', active: true },
    ],
};

const BAR = treeOf(storedTree([
    { id: 'plain', k: 'item', link: { k: 'cat', id: 4 }, sub: 'none' },
    { id: 'german', k: 'item', t: { de: 'Verkauf' }, link: { k: 'cat', id: 5 }, sub: 'none' },
    { id: 'titled', k: 'item', t: { '*': 'Sale' }, link: { k: 'cat', id: 5 }, sub: 'mega', kids: [] },
])).parts;

const chosen = (partId: string, code: string, shown = 'Bags', catalogue: Catalogue | null = CATALOGUE): StoredObject | null => {
    const part: Part | undefined = locate(BAR, partId)?.part;
    assert.ok(part);

    return linkChoice(descriptions, catalogue, BAR, part, { code, shown, untitled: 'New item' });
};

describe('what an item becomes when what it leads to is chosen', () => {
    const rows: readonly (readonly [string, StoredObject | null, StoredObject])[] = [
        ['a category: the first one the shop shows that has no item yet', chosen('plain', 'cat'), { link: { k: 'cat', id: 6 } }],
        ['a page: the first one that is switched on', chosen('plain', 'cms'), { link: { k: 'cms', id: 'about' } }],
        [
            'an address: one to complete, under the name the item showed until then',
            chosen('plain', 'url'),
            { link: { k: 'url', u: 'https://' }, t: { '*': 'Bags' } },
        ],
        [
            'an address, for an item that showed no name: under the name of a new one',
            chosen('plain', 'url', ''),
            { link: { k: 'url', u: 'https://' }, t: { '*': 'New item' } },
        ],
        ['an address, for an item somebody named: the name stays as it is', chosen('titled', 'url'), { link: { k: 'url', u: 'https://' } }],
        [
            'an address, for an item one store view alone has a name for: that name, and the one it showed in the others',
            chosen('german', 'url'),
            { link: { k: 'url', u: 'https://' }, t: { de: 'Verkauf', '*': 'Bags' } },
        ],
        [
            'nowhere, for an item that opens nothing: named, and opening a dropdown, or it would do nothing',
            chosen('plain', 'none'),
            { link: { k: 'none' }, t: { '*': 'Bags' }, sub: 'drop' },
        ],
        ['nowhere, for an item that opens something: what it opens stays', chosen('titled', 'none'), { link: { k: 'none' } }],
    ];
    for (const [what, become, expected] of rows) {
        it(`is ${what}`, () => assert.deepEqual(become, expected));
    }

    it('is nothing while the shop has nothing of that sort to lead to', () => {
        assert.equal(chosen('plain', 'cms', 'Bags', { ...CATALOGUE, pages: [] }), null);
        assert.equal(chosen('plain', 'cat', 'Bags', null), null);
    });
});
