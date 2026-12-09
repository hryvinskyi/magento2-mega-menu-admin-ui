/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a row of the tree offers to do with its part: move it among its neighbours, copy it, add to it what its kind
 * accepts, take it out.
 *
 * The draft every test starts from has a plain item, an item opening a panel of three columns, an empty dropdown and
 * a second plain item at the end, so a part at the first place, a part at the last and a part between two others each
 * have a row of their own.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import type { Tree } from '../domain/tree.ts';
import { rowOffers } from './row-offers.ts';

const descriptions = editorDescriptions();

const item = (id: string, sub: string, kids?: readonly StoredValue[]): StoredValue =>
    (kids === undefined
        ? { id, k: 'item', link: { k: 'none' }, sub }
        : { id, k: 'item', link: { k: 'none' }, sub, kids });

const column = (id: string): StoredValue => ({ id, k: 'col', w: 12, kids: [] });

const tree = (): Tree => treeOf(storedTree([
    item('plain', 'none'),
    item('pan', 'mega', [column('colA'), column('colB'), column('colC')]),
    item('drop', 'drop', []),
    item('tail', 'none'),
]));

/** Every offer of a row, in the order it is made: what it does, and the kind it adds where it adds one. */
const offered = (from: Tree, partId: string): readonly string[] =>
    rowOffers(from, descriptions, partId)
        .map((offer) => (offer.adds === null ? offer.kind : `${offer.kind} ${offer.adds.code}`));

describe('what a row offers', () => {
    const rows: readonly (readonly [string, string, readonly string[]])[] = [
        [
            'a part between two others opening a panel: only a column stands in a panel, so that is all it adds',
            'pan',
            ['moveUp', 'moveDown', 'duplicate', 'add col', 'delete'],
        ],
        [
            'a column between two others: the kinds that stand in a column, and a column is not one of them',
            'colB',
            ['moveUp', 'moveDown', 'duplicate', 'add cats', 'add links', 'delete'],
        ],
        [
            'an empty dropdown: the kinds that stand in a dropdown, which an empty one holds as a full one does',
            'drop',
            ['moveUp', 'moveDown', 'duplicate', 'add item', 'add cats', 'delete'],
        ],
        [
            'the part at the first place, which nothing stands inside: no moving up, and nothing to add',
            'plain',
            ['moveDown', 'duplicate', 'delete'],
        ],
        [
            'the part at the last place: no moving down',
            'tail',
            ['moveUp', 'duplicate', 'delete'],
        ],
    ];

    for (const [what, partId, expected] of rows) {
        it(`is, for ${what}`, () => {
            assert.deepEqual(offered(tree(), partId), expected);
        });
    }
});

describe('moving a part among its neighbours', () => {
    it('is one place earlier going up and one place later going down, as the model counts places', () => {
        const moves = rowOffers(tree(), descriptions, 'colB')
            .filter((offer) => offer.edit.kind === 'move')
            .map((offer) => offer.edit);

        assert.deepEqual(moves, [
            { kind: 'move', move: { partId: 'colB', parentId: 'pan', index: 0 } },
            { kind: 'move', move: { partId: 'colB', parentId: 'pan', index: 2 } },
        ]);
    });
});

describe('a part the menu no longer has', () => {
    it('offers nothing at all, so a menu left open over it does nothing', () => {
        assert.deepEqual(rowOffers(tree(), descriptions, 'nope'), []);
    });
});
