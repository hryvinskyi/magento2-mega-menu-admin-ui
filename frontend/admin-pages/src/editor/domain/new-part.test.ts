/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A part added to the tree: what it starts out with comes from what its kind says about itself, and the identifier
 * it gets is one no part of the tree has or had while the editor was open.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import type { Descriptions } from './kind-descriptions.ts';
import type { Refusal } from './tree-changes.ts';
import { parseTree, printTree } from './tree-document.ts';
import type { StoredObject } from './stored-values.ts';
import { locate, type Tree } from './tree.ts';
import { insertPart, removePart } from './tree-moves.ts';

const descriptions: Descriptions = editorDescriptions();

const tree = (): Tree => treeOf(storedTree([
    { id: 'it1', k: 'item', link: { k: 'none' }, sub: 'mega', kids: [{ id: 'col1', k: 'col', w: 12, kids: [] }] },
    { id: 'it5', k: 'item', link: { k: 'none' }, sub: 'none' },
    { id: 'stars1', k: 'stars' },
]));

/** The bar of the tree a change made, as a document; the test stops when the change was refused. */
function barAfterInsert(
    from: Tree,
    insertion: { kind: string; parentId: string | null; index: number; values: StoredObject }
): readonly unknown[] {
    const change = insertPart(from, descriptions, insertion);
    assert.ok(change.ok);
    const printed = printTree(change.tree)['kids'];
    assert.ok(Array.isArray(printed));

    return printed;
}

describe('what a new part starts out with', () => {
    it('carries the values its kind says a new one starts with', () => {
        const change = insertPart(tree(), descriptions, { kind: 'col', parentId: 'it1', index: 1, values: {} });
        assert.ok(change.ok);
        assert.deepEqual(printTree(change.tree)['kids'], [
            {
                id: 'it1',
                k: 'item',
                link: { k: 'none' },
                sub: 'mega',
                kids: [{ id: 'col1', k: 'col', w: 12, kids: [] }, { id: 'p1', k: 'col', w: 12, kids: [] }],
            },
            { id: 'it5', k: 'item', link: { k: 'none' }, sub: 'none' },
            { id: 'stars1', k: 'stars' },
        ]);
    });

    it('holds what the submenu it opens starts out holding, each part with its own starting values', () => {
        const bar = barAfterInsert(tree(), { kind: 'item', parentId: null, index: 3, values: { sub: 'mega' } });
        assert.deepEqual(bar[3], {
            id: 'p1',
            k: 'item',
            link: { k: 'none' },
            sub: 'mega',
            kids: [{ id: 'p2', k: 'col', w: 3, kids: [] }, { id: 'p3', k: 'col', w: 9, kids: [] }],
        });
    });

    it('keeps the values the screen gives it beside the ones its kind gives', () => {
        const bar = barAfterInsert(tree(), { kind: 'item', parentId: null, index: 0, values: { t: { '*': 'Shoes' } } });
        assert.deepEqual(bar[0], { id: 'p1', k: 'item', link: { k: 'none' }, sub: 'none', t: { '*': 'Shoes' } });
    });

    it('stands last when it is added past the end of the list it joins', () => {
        const bar = barAfterInsert(tree(), { kind: 'cats', parentId: null, index: 99, values: {} });
        assert.deepEqual(bar[3], { id: 'p1', k: 'cats', root: { k: 'root' }, hideEmpty: true });
    });

    it('starts without the value of a field that does not show where it is put, as a heading outside a column', () => {
        const change = insertPart(tree(), descriptions, { kind: 'cats', parentId: 'col1', index: 0, values: {} });
        assert.ok(change.ok);
        assert.deepEqual(locate(change.tree.parts, 'p1')?.part.values, {
            root: { k: 'root' }, t: { '*': 'Categories' }, hideEmpty: true,
        });
        const inBar = insertPart(tree(), descriptions, { kind: 'cats', parentId: null, index: 0, values: {} });
        assert.ok(inBar.ok);
        assert.equal(locate(inBar.tree.parts, 'p1')?.part.values['t'], undefined);
    });
});

describe('the identifier a new part gets', () => {
    it('is one no part of the tree has, and is not given again once the part is gone', () => {
        const first = insertPart(tree(), descriptions, { kind: 'cats', parentId: null, index: 0, values: {} });
        assert.ok(first.ok);
        const second = insertPart(first.tree, descriptions, { kind: 'cats', parentId: null, index: 0, values: {} });
        assert.ok(second.ok);
        const removed = removePart(second.tree, descriptions, 'p2');
        assert.ok(removed.ok);
        const third = insertPart(removed.tree, descriptions, { kind: 'cats', parentId: null, index: 0, values: {} });
        assert.ok(third.ok);
        assert.deepEqual(third.tree.parts.map((part) => part.id), ['p3', 'p1', 'it1', 'it5', 'stars1']);
    });

    it('is above every identifier of that shape the draft already holds', () => {
        const held = treeOf(storedTree([{ id: 'p7', k: 'cats' }]));
        const change = insertPart(held, descriptions, { kind: 'cats', parentId: null, index: 1, values: {} });
        assert.ok(change.ok);
        assert.deepEqual(change.tree.parts.map((part) => part.id), ['p7', 'p8']);
    });

    it('differs from what is added to another reading of the same menu, as a campaign and the regular menu are', () => {
        const added = (mark: string): readonly string[] => {
            const reading = parseTree(storedTree([{ id: 'it1', k: 'cats' }]), mark);
            assert.ok(reading.ok);
            const change = insertPart(reading.tree, descriptions, { kind: 'cats', parentId: null, index: 0, values: {} });
            assert.ok(change.ok);

            return change.tree.parts.map((part) => part.id);
        };
        assert.deepEqual([added('kept'), added('sale')], [['pkept1', 'it1'], ['psale1', 'it1']]);
    });
});

describe('what is not added', () => {
    const rows: readonly (readonly [string, { kind: string; parentId: string | null; index: number; values: StoredObject }, Refusal])[] = [
        [
            'a kind this screen has no description of',
            { kind: 'stars', parentId: null, index: 0, values: {} },
            { code: 'kind-not-described', kind: 'stars' },
        ],
        [
            'a field the kind does not name, so the screen never writes one it does not know',
            { kind: 'col', parentId: 'it1', index: 0, values: { nope: 1 } },
            { code: 'field-not-described', kind: 'col', field: 'nope' },
        ],
        [
            'a kind that does not stand where it is added',
            { kind: 'links', parentId: null, index: 0, values: {} },
            { code: 'kind-may-not-stand-here', partId: 'p1', kind: 'links', place: 'top' },
        ],
    ];
    for (const [rule, insertion, refusal] of rows) {
        it(`is refused: ${rule}`, () => {
            const from = tree();
            const change = insertPart(from, descriptions, insertion);
            assert.ok(!change.ok);
            assert.deepEqual(change.refusal, refusal);
            assert.deepEqual(from.parts.map((part) => part.id), ['it1', 'it5', 'stars1']);
        });
    }
});
