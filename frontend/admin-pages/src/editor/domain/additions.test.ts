/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Adding something to a menu: the ways the kinds allow a thing to be added, where it lands, and whether the menu
 * already leads to it.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { byHandKind, ledInMenu, waysFor } from './additions.ts';
import type { StoredObject, StoredValue } from './stored-values.ts';
import type { Tree } from './tree.ts';

const descriptions = editorDescriptions();

const CATEGORY: StoredObject = { k: 'cat', id: 12 };
const PAGE: StoredObject = { k: 'cms', id: 'contact' };

const item = (id: string, link: StoredValue = { k: 'none' }, sub = 'none', kids?: readonly StoredValue[]): StoredValue =>
    (kids === undefined ? { id, k: 'item', link, sub } : { id, k: 'item', link, sub, kids });

/** A bar of one item, which opens a panel holding one column with one block of links in it. */
const withPanel = (): Tree => treeOf(storedTree([
    item('bags', { k: 'none' }, 'mega', [{ id: 'col', k: 'col', w: 12, kids: [{ id: 'block', k: 'links', kids: [] }] }]),
]));

const barOf = (...kids: readonly StoredValue[]): Tree => treeOf(storedTree(kids));

describe('the ways a thing found in the shop can be added', () => {
    it('are every kind of part that leads by a reference of its kind, in the order the shop describes them', () => {
        const ways = waysFor(descriptions, barOf(item('bags')), null, CATEGORY);

        assert.deepEqual(ways.map((way) => [way.kind, way.insertion.parentId]), [['item', null], ['cats', null]]);
    });

    it('leave out a kind whose reference field does not accept it', () => {
        const ways = waysFor(descriptions, barOf(item('bags')), null, PAGE);

        assert.deepEqual(ways.map((way) => way.kind), ['item']);
    });

    it('write the reference into the field that kind of part leads by', () => {
        const ways = waysFor(descriptions, barOf(item('bags')), null, CATEGORY);

        assert.deepEqual(ways.map((way) => way.insertion.values), [{ link: CATEGORY }, { root: CATEGORY }]);
    });
});

describe('where a thing lands', () => {
    it('is last in the bar when it is added into no part of the menu', () => {
        const ways = waysFor(descriptions, barOf(item('bags'), item('sale')), null, PAGE);

        assert.deepEqual(ways.map((way) => [way.insertion.parentId, way.insertion.index]), [[null, 2]]);
    });

    it('is inside the part it is added into', () => {
        const ways = waysFor(descriptions, withPanel(), 'block', PAGE);

        assert.deepEqual(ways.map((way) => [way.kind, way.insertion.parentId]), [['link', 'block']]);
    });

    it('is nowhere at all when that part may hold nothing of the kinds the thing becomes', () => {
        const ways = waysFor(descriptions, withPanel(), 'col', PAGE);

        assert.deepEqual(ways, [], 'and not somewhere else in the menu, which is not where it was added');
    });
});

describe('what the menu already leads to', () => {
    it('is a reference some part of it holds in a field of its own', () => {
        const tree = barOf(item('bags', CATEGORY), item('sale'));

        assert.ok(ledInMenu(descriptions, tree, CATEGORY) === true);
        assert.ok(ledInMenu(descriptions, tree, PAGE) === false);
    });

    it('counts a part standing anywhere in the menu, not only in the bar', () => {
        const tree = treeOf(storedTree([
            item('bags', { k: 'none' }, 'mega', [{
                id: 'col',
                k: 'col',
                w: 12,
                kids: [{ id: 'block', k: 'links', kids: [{ id: 'one', k: 'link', link: PAGE }] }],
            }]),
        ]));

        assert.ok(ledInMenu(descriptions, tree, PAGE) === true);
    });
});

describe('the kind a thing typed by hand is added as', () => {
    it('is the first kind of part that leads by a reference and may stand where it lands', () => {
        assert.ok(byHandKind(descriptions, barOf(item('bags')), null)?.kind.code === 'item');
        assert.ok(byHandKind(descriptions, withPanel(), 'block')?.kind.code === 'link');
    });

    it('comes with the field that kind of part leads by, so the drawer offers what that field accepts', () => {
        const hand = byHandKind(descriptions, barOf(item('bags')), null);

        assert.ok(hand?.field.name === 'link');
        assert.deepEqual(hand?.field.referenceKinds, ['cat', 'cms', 'url', 'none']);
    });
});
