/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor may do to a tree: a part dragged somewhere else, a part copied, a part taken out, one field of one
 * part set — and everything the kinds' own descriptions refuse, each refusal a code the screen words.
 *
 * The draft every test starts from has a panel of one column with a links block in it, a dropdown three items deep, a
 * plain item, a category group, two more dropdowns and a part of a kind no screen can edit.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import type { Descriptions } from './kind-descriptions.ts';
import type { Refusal } from './tree-changes.ts';
import { printTree } from './tree-document.ts';
import type { StoredValue } from './stored-values.ts';
import { partIds, type Tree } from './tree.ts';
import { duplicatePart, movePart, removePart, setPartField } from './tree-moves.ts';

const descriptions: Descriptions = editorDescriptions();

const item = (id: string, sub: string, kids?: readonly StoredValue[]): StoredValue =>
    (kids === undefined
        ? { id, k: 'item', link: { k: 'none' }, sub }
        : { id, k: 'item', link: { k: 'none' }, sub, kids });

const tree = (): Tree => treeOf(storedTree([
    item('it1', 'mega', [{ id: 'col1', k: 'col', w: 12, kids: [{ id: 'blk1', k: 'links', kids: [{ id: 'lnk1', k: 'link', link: { k: 'url', u: '/sale' } }] }] }]),
    item('it2', 'drop', [item('it3', 'drop', [item('it4', 'drop', [])])]),
    { id: 'it5', k: 'item', link: { k: 'cat', id: 7 }, sub: 'none', hl: true, cond: null },
    { id: 'cat1', k: 'cats', root: { k: 'root' } },
    item('it6', 'drop', [item('it7', 'drop', [])]),
    item('it8', 'drop', []),
    { id: 'stars1', k: 'stars' },
]));

const barIds = (from: Tree): readonly string[] => from.parts.map((part) => part.id);

/** The part of a printed tree that stands at `path`, read as the document holds it. */
function printedAt(from: Tree, path: readonly number[]): unknown {
    let level: unknown = printTree(from)['kids'];
    let printed: unknown = null;
    for (const index of path) {
        assert.ok(Array.isArray(level));
        printed = level[index];
        assert.ok(printed !== null && typeof printed === 'object');
        level = Reflect.get(printed, 'kids');
    }

    return printed;
}

describe('a part dragged somewhere else', () => {
    it('stands where it was dropped', () => {
        const change = movePart(tree(), descriptions, { partId: 'it5', parentId: null, index: 0 });
        assert.ok(change.ok);
        assert.deepEqual(barIds(change.tree), ['it5', 'it1', 'it2', 'cat1', 'it6', 'it8', 'stars1']);
    });

    it('keeps its identifier and everything inside it', () => {
        const change = movePart(tree(), descriptions, { partId: 'it2', parentId: null, index: 0 });
        assert.ok(change.ok);
        assert.deepEqual(printedAt(change.tree, [0]), {
            id: 'it2',
            k: 'item',
            link: { k: 'none' },
            sub: 'drop',
            kids: [{
                id: 'it3',
                k: 'item',
                link: { k: 'none' },
                sub: 'drop',
                kids: [{ id: 'it4', k: 'item', link: { k: 'none' }, sub: 'drop', kids: [] }],
            }],
        });
    });

    it('opens its dropdown at the deepest place it still opens', () => {
        const change = movePart(tree(), descriptions, { partId: 'it8', parentId: 'it3', index: 1 });
        assert.ok(change.ok);
        assert.deepEqual(partIds(change.tree).filter((id) => id.startsWith('it')), ['it1', 'it2', 'it3', 'it4', 'it8', 'it5', 'it6', 'it7']);
    });
});

describe('a drag the kinds refuse', () => {
    const rows: readonly (readonly [string, { partId: string; parentId: string | null; index: number }, Refusal])[] = [
        [
            'a block dropped in the bar, where only an item or a category group stands',
            { partId: 'blk1', parentId: null, index: 0 },
            { code: 'kind-may-not-stand-here', partId: 'blk1', kind: 'links', place: 'top' },
        ],
        [
            'an item dropped in a column',
            { partId: 'it5', parentId: 'col1', index: 0 },
            { code: 'kind-may-not-stand-here', partId: 'it5', kind: 'item', place: 'column' },
        ],
        [
            'a link dropped outside a block',
            { partId: 'lnk1', parentId: 'col1', index: 0 },
            { code: 'kind-may-not-stand-here', partId: 'lnk1', kind: 'link', place: 'column' },
        ],
        [
            'a column dropped anywhere but a panel',
            { partId: 'col1', parentId: null, index: 0 },
            { code: 'kind-may-not-stand-here', partId: 'col1', kind: 'col', place: 'top' },
        ],
        [
            'a panel asked for inside a dropdown',
            { partId: 'it1', parentId: 'it2', index: 0 },
            { code: 'submenu-may-not-open-here', partId: 'it1', submenu: 'mega', place: 'dropdown' },
        ],
        [
            'a dropdown deeper than dropdowns open',
            { partId: 'it8', parentId: 'it4', index: 0 },
            { code: 'submenu-may-not-open-here', partId: 'it8', submenu: 'drop', place: 'dropdown' },
        ],
        [
            'a part whose own dropdown opens where it lands, holding one that would not',
            { partId: 'it6', parentId: 'it3', index: 0 },
            { code: 'submenu-may-not-open-here', partId: 'it7', submenu: 'drop', place: 'dropdown' },
        ],
        [
            'a part dropped in one that holds nothing at all',
            { partId: 'it5', parentId: 'lnk1', index: 0 },
            { code: 'place-holds-no-parts', partId: 'lnk1', kind: 'link' },
        ],
        [
            'a part dropped in an item nothing opens under',
            { partId: 'cat1', parentId: 'it5', index: 0 },
            { code: 'place-holds-no-parts', partId: 'it5', kind: 'item' },
        ],
        [
            'a part dropped inside something it holds',
            { partId: 'it2', parentId: 'it4', index: 0 },
            { code: 'part-inside-itself', partId: 'it2' },
        ],
        [
            'a part dropped inside itself',
            { partId: 'it2', parentId: 'it2', index: 0 },
            { code: 'part-inside-itself', partId: 'it2' },
        ],
        [
            'a part the tree does not have',
            { partId: 'nope', parentId: null, index: 0 },
            { code: 'no-such-part', partId: 'nope' },
        ],
        [
            'a drop into a part the tree does not have',
            { partId: 'it5', parentId: 'nope', index: 0 },
            { code: 'no-such-part', partId: 'nope' },
        ],
        [
            'a part whose kind this screen has no description of',
            { partId: 'stars1', parentId: 'it2', index: 0 },
            { code: 'kind-not-described', kind: 'stars' },
        ],
        [
            'a drop into a part whose kind this screen has no description of',
            { partId: 'it5', parentId: 'stars1', index: 0 },
            { code: 'kind-not-described', kind: 'stars' },
        ],
    ];
    for (const [rule, move, refusal] of rows) {
        it(`is refused: ${rule}`, () => {
            const from = tree();
            const change = movePart(from, descriptions, move);
            assert.ok(!change.ok);
            assert.deepEqual(change.refusal, refusal);
            assert.deepEqual(partIds(from), partIds(tree()));
        });
    }
});

describe('a part taken out', () => {
    it('takes everything inside it with it', () => {
        const change = removePart(tree(), 'it2');
        assert.ok(change.ok);
        assert.deepEqual(partIds(change.tree), ['it1', 'col1', 'blk1', 'lnk1', 'it5', 'cat1', 'it6', 'it7', 'it8', 'stars1']);
    });

    it('is refused when the tree does not have it', () => {
        const change = removePart(tree(), 'nope');
        assert.ok(!change.ok);
        assert.deepEqual(change.refusal, { code: 'no-such-part', partId: 'nope' });
    });

    it('leaves the bar with nothing in it when it was the one part standing there', () => {
        const change = removePart(treeOf(storedTree([item('only', 'none')])), 'only');

        assert.ok(change.ok, 'emptying the bar is nobody’s to refuse');
        assert.deepEqual(partIds(change.tree), []);
    });
});

describe('a part copied', () => {
    it('stands next to the one it was copied from, holding everything it held, under identifiers of its own', () => {
        const change = duplicatePart(tree(), 'it2');

        assert.ok(change.ok);
        assert.deepEqual(printedAt(change.tree, [2]), {
            id: 'p1',
            k: 'item',
            link: { k: 'none' },
            sub: 'drop',
            kids: [{
                id: 'p2',
                k: 'item',
                link: { k: 'none' },
                sub: 'drop',
                kids: [{ id: 'p3', k: 'item', link: { k: 'none' }, sub: 'drop', kids: [] }],
            }],
        });
        assert.deepEqual(partIds(change.tree), [
            'it1', 'col1', 'blk1', 'lnk1', 'it2', 'it3', 'it4', 'p1', 'p2', 'p3',
            'it5', 'cat1', 'it6', 'it7', 'it8', 'stars1',
        ], 'the part it was copied from keeps its own identifiers, and nothing else moved');
    });

    it('is refused when the tree does not have it', () => {
        const change = duplicatePart(tree(), 'nope');

        assert.ok(!change.ok);
        assert.deepEqual(change.refusal, { code: 'no-such-part', partId: 'nope' });
    });
});

describe('one field of one part set', () => {
    it('changes that part, keeps the fields no form of this screen edits, and leaves every other part alone', () => {
        const from = tree();
        const change = setPartField(from, descriptions, { partId: 'it5', field: 'badge', value: 'New' });
        assert.ok(change.ok);
        assert.deepEqual(printedAt(change.tree, [2]), {
            id: 'it5',
            k: 'item',
            link: { k: 'cat', id: 7 },
            sub: 'none',
            hl: true,
            cond: null,
            badge: 'New',
        });
        assert.deepEqual(printedAt(change.tree, [0]), printedAt(from, [0]));
    });

    it('gives an item whose submenu becomes a panel the column that panel starts with', () => {
        const change = setPartField(tree(), descriptions, { partId: 'it5', field: 'sub', value: 'mega' });
        assert.ok(change.ok);
        assert.deepEqual(printedAt(change.tree, [2]), {
            id: 'it5',
            k: 'item',
            link: { k: 'cat', id: 7 },
            sub: 'mega',
            hl: true,
            cond: null,
            kids: [{ id: 'p1', k: 'col', w: 12, kids: [] }],
        });
    });

    it('keeps the columns an item already holds when its submenu becomes another panel', () => {
        const change = setPartField(tree(), descriptions, { partId: 'it1', field: 'sub', value: 'tabs' });
        assert.ok(change.ok);
        const printed = printedAt(change.tree, [0]);
        assert.ok(printed !== null && typeof printed === 'object');
        assert.deepEqual(Reflect.get(printed, 'sub'), 'tabs');
        assert.deepEqual(printedAt(change.tree, [0, 0]), printedAt(tree(), [0, 0]));
    });

    const rows: readonly (readonly [string, { partId: string; field: string; value: StoredValue }, Refusal])[] = [
        [
            'a field the kind does not name',
            { partId: 'it5', field: 'nope', value: 1 },
            { code: 'field-not-described', kind: 'item', field: 'nope' },
        ],
        [
            'a submenu that holds nothing, under an item that holds parts',
            { partId: 'it2', field: 'sub', value: 'none' },
            { code: 'inside-has-nowhere-to-stand', partId: 'it2', kind: 'item' },
        ],
        [
            'a submenu whose parts are columns, under an item holding items',
            { partId: 'it2', field: 'sub', value: 'mega' },
            { code: 'kind-may-not-stand-here', partId: 'it3', kind: 'item', place: 'panel' },
        ],
        [
            'a submenu that does not open where the item stands',
            { partId: 'it3', field: 'sub', value: 'mega' },
            { code: 'submenu-may-not-open-here', partId: 'it3', submenu: 'mega', place: 'dropdown' },
        ],
        [
            'a part the tree does not have',
            { partId: 'nope', field: 'badge', value: 'New' },
            { code: 'no-such-part', partId: 'nope' },
        ],
        [
            'a part whose kind this screen has no description of',
            { partId: 'stars1', field: 'how', value: 'many' },
            { code: 'kind-not-described', kind: 'stars' },
        ],
    ];
    for (const [rule, change, refusal] of rows) {
        it(`is refused: ${rule}`, () => {
            const from = tree();
            const answer = setPartField(from, descriptions, change);
            assert.ok(!answer.ok);
            assert.deepEqual(answer.refusal, refusal);
            assert.deepEqual(printTree(from), printTree(tree()));
        });
    }
});

describe('the revision of the tree on the screen', () => {
    it('stays as it was when a change changes nothing, and advances with every change that does', () => {
        const from = tree();
        const standing = movePart(from, descriptions, { partId: 'it5', parentId: null, index: 2 });
        assert.ok(standing.ok);
        assert.equal(standing.tree.revision, from.revision);
        const sameValue = setPartField(from, descriptions, { partId: 'it5', field: 'sub', value: 'none' });
        assert.ok(sameValue.ok);
        assert.equal(sameValue.tree.revision, from.revision);
        const moved = movePart(from, descriptions, { partId: 'it5', parentId: null, index: 0 });
        assert.ok(moved.ok);
        assert.equal(moved.tree.revision, from.revision + 1);
    });
});
