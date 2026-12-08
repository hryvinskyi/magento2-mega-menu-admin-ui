/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The blocks of a panel: which kinds a column or a panel offers, where a new one is put, which columns a block may
 * move to, and when a part may be taken out.
 *
 * Every answer here is read from the descriptions, so each case is made through the model's own insertion and move:
 * what is proven is that the place these functions name is the place the model puts the part in.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { appendInsertion, columnsBeside, moveToEnd, offeredKinds, removable } from './blocks.ts';
import { partKind, type Descriptions, type KindDescription } from './kind-descriptions.ts';
import { locate, type Part, type Tree } from './tree.ts';
import { insertPart, movePart } from './tree-moves.ts';

const descriptions: Descriptions = editorDescriptions();

const panel = (): Tree => treeOf(storedTree([
    {
        id: 'it1', k: 'item', link: { k: 'none' }, sub: 'mega', kids: [
            { id: 'colA', k: 'col', w: 6, kids: [
                { id: 'b1', k: 'links', t: { '*': 'Help' }, kids: [] },
                { id: 'b2', k: 'cats', root: { k: 'root' } },
            ] },
            { id: 'colB', k: 'col', w: 6, kids: [] },
            { id: 'colC', k: 'col', w: 12, kids: [] },
        ],
    },
    { id: 'it2', k: 'item', link: { k: 'none' }, sub: 'none' },
]));

const part = (from: Tree, id: string): Part => {
    const found = locate(from.parts, id);
    assert.ok(found !== null, `the tree has ${id}`);

    return found.part;
};

const codes = (kinds: readonly KindDescription[]): readonly string[] => kinds.map((kind) => kind.code);

describe('the kinds a part offers to hold', () => {
    const seventh: KindDescription = {
        code: 'video',
        label: 'Video',
        fields: [],
        places: ['column'],
        placeOfChildren: null,
        submenuField: null,
        startingValues: {},
        startingChildren: [],
    };

    it('are the described kinds that stand where its parts stand, in the order the descriptions give them', () => {
        const withSeventh: Descriptions = { ...descriptions, parts: [...descriptions.parts, seventh] };

        assert.deepEqual(codes(offeredKinds(withSeventh, part(panel(), 'colA'))), ['cats', 'links', 'video']);
        assert.deepEqual(codes(offeredKinds(descriptions, part(panel(), 'colA'))), ['cats', 'links']);
    });

    it('are the columns for the part that opens a panel, and nothing for a part that holds no list of these', () => {
        assert.deepEqual(codes(offeredKinds(descriptions, part(panel(), 'it1'))), ['col']);
        assert.deepEqual(offeredKinds(descriptions, part(panel(), 'it2')), []);
        assert.deepEqual(offeredKinds(descriptions, part(panel(), 'b1')), [], 'links stand inside a block, which no list here draws');
    });
});

describe('a part added to what a part holds', () => {
    it('stands in that column, after the blocks it already holds, and leaves the other columns alone', () => {
        const from = panel();
        const insertion = appendInsertion(from.parts, 'colA', 'links');
        assert.ok(insertion !== null);
        const change = insertPart(from, descriptions, insertion);
        assert.ok(change.ok);

        const ids = (id: string): readonly string[] => part(change.tree, id).children.map((child) => child.id);
        assert.deepEqual(ids('colA').slice(0, 2), ['b1', 'b2']);
        assert.equal(ids('colA').length, 3);
        assert.equal(part(change.tree, ids('colA')[2] ?? '').kind, 'links');
        assert.deepEqual(ids('colB'), []);
    });

    it('is a column with the width its description gives, standing after the columns the panel holds', () => {
        const wider: Descriptions = {
            ...descriptions,
            parts: descriptions.parts.map((kind) => (kind.code === 'col' ? { ...kind, startingValues: { w: 4 } } : kind)),
        };
        const from = panel();
        const insertion = appendInsertion(from.parts, 'it1', 'col');
        assert.ok(insertion !== null);
        const change = insertPart(from, wider, insertion);
        assert.ok(change.ok);

        const columns = part(change.tree, 'it1').children;
        assert.deepEqual(columns.map((column) => column.id).slice(0, 3), ['colA', 'colB', 'colC']);
        assert.equal(columns.length, 4);
        assert.equal(columns[3]?.values['w'], partKind(wider, 'col')?.startingValues['w']);
    });

    it('is not placed in a part the tree does not have', () => {
        assert.equal(appendInsertion(panel().parts, 'nowhere', 'links'), null);
    });
});

describe('the columns a block may move to', () => {
    it('are the other columns of its panel, in their order, each with its place among them', () => {
        const beside = columnsBeside(descriptions, panel().parts, 'b1');

        assert.deepEqual(beside.map((column) => [column.part.id, column.position]), [['colB', 2], ['colC', 3]]);
    });

    it('are none for a part that is not a block, and none for a block alone in its panel', () => {
        assert.deepEqual(columnsBeside(descriptions, panel().parts, 'colA'), []);
        assert.deepEqual(columnsBeside(descriptions, panel().parts, 'it1'), []);
        assert.deepEqual(columnsBeside(descriptions, panel().parts, 'nowhere'), []);
        const alone = treeOf(storedTree([{
            id: 'it1', k: 'item', link: { k: 'none' }, sub: 'mega', kids: [
                { id: 'colA', k: 'col', w: 12, kids: [{ id: 'b1', k: 'links', kids: [] }] },
            ],
        }]));
        assert.deepEqual(columnsBeside(descriptions, alone.parts, 'b1'), []);
    });
});

describe('a block moved to another column', () => {
    it('stands in that column with its identifier and its values, and has left the one it stood in', () => {
        const from = panel();
        const move = moveToEnd(from.parts, 'b1', 'colC');
        assert.ok(move !== null);
        const change = movePart(from, descriptions, move);
        assert.ok(change.ok);

        assert.deepEqual(part(change.tree, 'colC').children.map((child) => child.id), ['b1']);
        assert.deepEqual(part(change.tree, 'colA').children.map((child) => child.id), ['b2']);
        assert.deepEqual(part(change.tree, 'b1').values, part(from, 'b1').values);
    });

    it('goes after the blocks the column already holds', () => {
        const from = panel();
        const first = movePart(from, descriptions, { partId: 'b1', parentId: 'colB', index: 0 });
        assert.ok(first.ok);
        const move = moveToEnd(first.tree.parts, 'b2', 'colB');
        assert.ok(move !== null);
        const change = movePart(first.tree, descriptions, move);
        assert.ok(change.ok);

        assert.deepEqual(part(change.tree, 'colB').children.map((child) => child.id), ['b1', 'b2']);
    });

    it('is not asked of a column the tree does not have', () => {
        assert.equal(moveToEnd(panel().parts, 'b1', 'nowhere'), null);
    });
});

describe('a part taken out', () => {
    it('is any block, and a column with nothing in it', () => {
        assert.equal(removable(descriptions, part(panel(), 'b1')), true);
        assert.equal(removable(descriptions, part(panel(), 'colB')), true);
    });

    it('is never a column that still holds blocks, so that taking it out does not lose them unasked', () => {
        assert.equal(removable(descriptions, part(panel(), 'colA')), false);
    });
});
