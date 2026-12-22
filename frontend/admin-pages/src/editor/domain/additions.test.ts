/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Adding something to a menu: the ways the kinds allow a thing to be added, where it lands, and whether the bar
 * already leads to it.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { addingWith, groupWay, ledInBar, waysFor } from './additions.ts';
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

describe('what the bar already leads to', () => {
    it('is a reference some part of it holds in a field of its own', () => {
        const tree = barOf(item('bags', CATEGORY), item('sale'));

        assert.equal(ledInBar(descriptions, tree, CATEGORY), true);
        assert.equal(ledInBar(descriptions, tree, PAGE), false);
    });

    it('does not count what only a panel leads to, since that is not in the bar', () => {
        const tree = treeOf(storedTree([
            item('bags', { k: 'none' }, 'mega', [{
                id: 'col',
                k: 'col',
                w: 12,
                kids: [{ id: 'block', k: 'links', kids: [{ id: 'one', k: 'link', link: PAGE }] }],
            }]),
        ]));

        assert.equal(ledInBar(descriptions, tree, PAGE), false);
    });
});

describe('a part of the shop\'s own made ready to add', () => {
    const ADDRESS: StoredObject = { k: 'url', u: '/' };
    const NOTHING: StoredObject = { k: 'none' };

    it('is the first kind that leads by that reference and may stand where it lands, with a title to start from', () => {
        const way = addingWith(descriptions, barOf(item('bags')), null, ADDRESS, { title: 'New link' });

        assert.ok(way !== null);
        assert.equal(way.kind, 'item');
        assert.deepEqual(way.insertion.values, { link: ADDRESS, t: { '*': 'New link' } });
        assert.equal(way.insertion.parentId, null);
    });

    it('is a link where it lands inside a block of links, since an item does not stand there', () => {
        const way = addingWith(descriptions, withPanel(), 'block', ADDRESS, { title: 'New link' });

        assert.ok(way !== null);
        assert.equal(way.kind, 'link');
    });

    it('opens the submenu it is asked to, so a title that leads nowhere has something to open', () => {
        const way = addingWith(descriptions, barOf(item('bags')), null, NOTHING, { title: 'New item', submenu: 'drop' });

        assert.deepEqual(way?.insertion.values, { link: NOTHING, t: { '*': 'New item' }, sub: 'drop' });
    });

    it('leaves the submenu out where the kinds do not let one open, rather than not being added at all', () => {
        const deep = barOf(item('a', NOTHING, 'drop', [item('b', NOTHING, 'drop', [item('c', NOTHING, 'drop', [])])]));

        const way = addingWith(descriptions, deep, 'c', NOTHING, { title: 'New item', submenu: 'drop' });

        assert.ok(way !== null);
        assert.deepEqual(way.insertion.values, { link: NOTHING, t: { '*': 'New item' } });
    });

    it('is nothing where no kind that leads by it may stand', () => {
        assert.equal(addingWith(descriptions, withPanel(), 'col', NOTHING, { title: 'New item' }), null);
    });
});

describe('a group of subcategories made ready to add', () => {
    it('is over the top of the catalogue where it lands in the bar', () => {
        const way = groupWay(descriptions, barOf(item('bags')), null);

        assert.ok(way !== null);
        assert.equal(way.kind, 'cats');
        assert.deepEqual(way.insertion.values, {});
        assert.equal(way.insertion.parentId, null);
    });

    it('is over the category the part it lands in leads to', () => {
        const tree = barOf(item('bags', CATEGORY, 'drop', []));

        assert.deepEqual(groupWay(descriptions, tree, 'bags')?.insertion.values, { root: CATEGORY });
    });

    it('is nothing where the kinds do not let a group stand', () => {
        assert.equal(groupWay(descriptions, barOf(item('bags')), 'bags'), null);
    });
});
