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
import type { TreeEdit } from '../application/tree-edits.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import type { Tree } from '../domain/tree.ts';
import { rowOffers, type RowOffer } from './row-offers.ts';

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

/** The offers of a row that are made and cannot be taken. */
const unavailable = (from: Tree, partId: string): readonly string[] =>
    rowOffers(from, descriptions, partId).filter((offer) => offer.disabled).map((offer) => offer.kind);

/** What the row offers to add, where it offers anything. */
const toAdd = (from: Tree, partId: string): readonly RowOffer[] =>
    rowOffers(from, descriptions, partId).filter((offer) => offer.kind === 'add');

/** The change each offer makes of the menu; nothing for an offer that opens a pane instead. */
const changesOf = (offers: readonly RowOffer[]): readonly (TreeEdit | null)[] =>
    offers.map((offer) => offer.taken<TreeEdit | null>({ edit: (edit) => edit, addInto: () => null }));

/** The part each offer opens the adding of; nothing for an offer that changes the menu itself. */
const addsIntoOf = (offers: readonly RowOffer[]): readonly (string | null)[] =>
    offers.map((offer) => offer.taken<string | null>({ edit: () => null, addInto: (partId) => partId }));

describe('the menu of a row, wherever that row stands', () => {
    it('offers the same things in the same order, and marks the ones that would change nothing as out of reach', () => {
        const made = tree();
        const whole = ['moveUp', 'moveDown', 'duplicate', 'add', 'delete'];

        assert.deepEqual(offered(made, 'colA'), whole, 'the first column of the panel');
        assert.deepEqual(offered(made, 'colB'), whole, 'the column between the other two');
        assert.deepEqual(offered(made, 'colC'), whole, 'the last column');

        assert.deepEqual(unavailable(made, 'colA'), ['moveUp'], 'the first of them cannot be moved up');
        assert.deepEqual(unavailable(made, 'colB'), [], 'the one between two others can be moved either way');
        assert.deepEqual(unavailable(made, 'colC'), ['moveDown'], 'the last of them cannot be moved down');
    });
});

describe('what a row offers to add', () => {
    it('is the one kind that stands inside its part, added as the offer is taken', () => {
        const made = tree();

        assert.deepEqual(offered(made, 'pan'), ['moveUp', 'moveDown', 'duplicate', 'add col', 'delete']);
        assert.deepEqual(
            changesOf(toAdd(made, 'pan')),
            [{ kind: 'add', insertion: { kind: 'col', parentId: 'pan', index: 3, values: {} } }],
            'a panel holds columns and nothing else, so there is nothing to choose'
        );
    });

    it('is the pane that asks which, where several kinds stand inside its part', () => {
        const made = tree();

        assert.deepEqual(addsIntoOf(toAdd(made, 'drop')), ['drop']);
        assert.deepEqual(changesOf(toAdd(made, 'drop')), [null], 'and nothing is added until it has been asked');
    });

    it('is nothing at all for a part nothing stands inside, there being nothing to offer', () => {
        const made = tree();

        assert.deepEqual(offered(made, 'plain'), ['moveUp', 'moveDown', 'duplicate', 'delete']);
        assert.deepEqual(toAdd(made, 'plain'), []);
    });
});

describe('moving a part among its neighbours', () => {
    it('is one place earlier going up and one place later going down, as the model counts places', () => {
        const moves = rowOffers(tree(), descriptions, 'colB')
            .filter((offer) => offer.kind === 'moveUp' || offer.kind === 'moveDown');

        assert.deepEqual(changesOf(moves), [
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
