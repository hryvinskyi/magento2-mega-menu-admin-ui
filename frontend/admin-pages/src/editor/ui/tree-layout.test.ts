/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the tree draws and offers: its rows in the order a person reads them, what each row carries, and — while a
 * part is picked up — every place it could be put down, each either open to it or refused with the kinds' own reason.
 *
 * The draft every test starts from has a panel with a column and a links block in it, two plain items, and a
 * dropdown holding another dropdown holding a third.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import type { Part } from '../domain/tree.ts';
import {
    allowedSlots,
    layoutTree,
    partTitle,
    slotKey,
    type DropSlot,
    type TreeEntry,
    type TreeRow,
} from './tree-layout.ts';

const descriptions = editorDescriptions();

const item = (id: string, sub: string, kids?: readonly StoredValue[]): StoredValue =>
    (kids === undefined
        ? { id, k: 'item', link: { k: 'none' }, sub }
        : { id, k: 'item', link: { k: 'none' }, sub, kids });

const tree = () => treeOf(storedTree([
    item('mega', 'mega', [{ id: 'col', k: 'col', w: 12, kids: [{ id: 'block', k: 'links', kids: [
        { id: 'link', k: 'link', link: { k: 'url', u: '/sale' } },
    ] }] }]),
    item('plain', 'none'),
    item('other', 'none'),
    item('drop1', 'drop', [item('drop2', 'drop', [item('drop3', 'drop', [])])]),
    item('empty', 'drop', []),
]));

const isRow = (entry: TreeEntry): entry is TreeRow => entry.type === 'row';
const isSlot = (entry: TreeEntry): entry is DropSlot => entry.type === 'slot';
const slots = (entries: readonly TreeEntry[]): readonly DropSlot[] => entries.filter(isSlot);
const slotOf = (entries: readonly TreeEntry[], parentId: string | null, index: number): DropSlot | undefined =>
    slots(entries).find((slot) => slot.parentId === parentId && slot.index === index);

describe('the rows of the tree', () => {
    it('stand in the order a person reads them, each at its depth with its place among its siblings', () => {
        const rows = layoutTree(tree(), descriptions, null).filter(isRow);

        assert.deepEqual(rows.map((row) => row.part.id), [
            'mega', 'col', 'block', 'link', 'plain', 'other', 'drop1', 'drop2', 'drop3', 'empty',
        ]);
        assert.deepEqual(rows.map((row) => row.depth), [0, 1, 2, 3, 0, 0, 0, 1, 2, 0]);
        const other = rows.find((row) => row.part.id === 'other');
        assert.deepEqual([other?.position, other?.siblings, other?.parentId], [3, 5, null]);
    });

    it('offer no place to put anything down while nothing is picked up', () => {
        assert.deepEqual(slots(layoutTree(tree(), descriptions, null)), []);
    });
});

describe('the places a picked-up part could be put down', () => {
    it('are numbered as the model counts them, with the part itself taken out of its list', () => {
        const entries = layoutTree(tree(), descriptions, 'other');

        const bar = slots(entries).filter((slot) => slot.parentId === null);
        assert.deepEqual(bar.map((slot) => slot.index), [0, 1, 2, 3, 4], 'four others stand in the bar: five places');
        const before = (index: number): string | undefined => {
            const at = entries.findIndex((entry) => isSlot(entry) && entry.parentId === null && entry.index === index);
            const next = entries.slice(at + 1).find(isRow);

            return next?.part.id;
        };
        assert.equal(before(2), 'drop1', 'the third place is the one before the fourth part of the bar, dropdown 1');
    });

    it('are refused with the kinds’ own reason where the part may not stand', () => {
        const entries = layoutTree(tree(), descriptions, 'block');

        const inTheBar = slotOf(entries, null, 0);
        assert.deepEqual(inTheBar?.refusal, { code: 'kind-may-not-stand-here', partId: 'block', kind: 'links', place: 'top' });
        assert.equal(slotOf(entries, 'col', 0)?.refusal, null, 'the column it stands in takes it');
    });

    it('are refused where what the part holds would not fit', () => {
        const entries = layoutTree(tree(), descriptions, 'drop1');

        assert.equal(slotOf(entries, null, 0)?.refusal, null, 'three dropdowns deep fit in the bar');
        assert.equal(slotOf(entries, 'empty', 0)?.refusal?.code, 'submenu-may-not-open-here', 'one level lower they do not');
    });

    it('are none inside a part that holds nothing, and none inside the part itself', () => {
        const entries = layoutTree(tree(), descriptions, 'drop1');

        assert.equal(slots(entries).some((slot) => slot.parentId === 'plain'), false, 'an item that opens nothing holds nothing');
        assert.equal(slots(entries).some((slot) => slot.parentId === 'link'), false, 'a link holds nothing');
        assert.equal(slots(entries).some((slot) => slot.parentId === 'drop2'), false, 'nor does the part hold itself');
        assert.ok(slotOf(entries, 'empty', 0), 'an empty dropdown holds parts');
    });

    it('include the place it stands in, once, as the one that changes nothing', () => {
        const entries = layoutTree(tree(), descriptions, 'other');

        const unchanged = slots(entries).filter((slot) => slot.unchanged);
        assert.deepEqual(unchanged.map((slot) => [slot.parentId, slot.index]), [[null, 2]]);
    });

    it('are, for the keyboard, only those the model accepts, in the order they stand on the screen', () => {
        const entries = layoutTree(tree(), descriptions, 'other');

        assert.ok(slots(entries).some((slot) => slot.refusal !== null), 'the fixture refuses somewhere');
        const open = allowedSlots(entries);
        assert.equal(open.every((slot) => slot.refusal === null), true);
        assert.deepEqual(open.map((slot) => slotKey(slot.parentId, slot.index)), slots(entries)
            .filter((slot) => slot.refusal === null)
            .map((slot) => slotKey(slot.parentId, slot.index)));
    });
});

/** The shop's kinds, with a glyph of its own named for each kind in `glyphs` and for no other. */
function glyphed(glyphs: Readonly<Record<string, string>>): Descriptions {
    const shop = editorDescriptions();

    return {
        ...shop,
        parts: shop.parts.map((kind) => {
            const glyph = glyphs[kind.code];

            return glyph === undefined ? kind : { ...kind, icon: glyph };
        }),
    };
}

/** What each row of the tree carries, by the part it draws. */
const carried = <T, >(entries: readonly TreeEntry[], read: (row: TreeRow) => T): readonly (readonly [string, T])[] =>
    entries.filter(isRow).map((row) => [row.part.id, read(row)] as const);

describe('what a row carries', () => {
    it('is the glyph its own kind names, and nothing at all where its kind names none', () => {
        const shop = glyphed({ item: 'label', col: 'view_column' });

        assert.deepEqual(carried(layoutTree(tree(), shop, null), (row) => row.glyph), [
            ['mega', 'label'],
            ['col', 'view_column'],
            ['block', ''],
            ['link', ''],
            ['plain', 'label'],
            ['other', 'label'],
            ['drop1', 'label'],
            ['drop2', 'label'],
            ['drop3', 'label'],
            ['empty', 'label'],
        ]);
    });

    it('says whether what it is called is a title of its own, so a kind reads beside the name only then', () => {
        const titled = treeOf(storedTree([
            { id: 'named', k: 'item', t: { '*': 'Bags' }, link: { k: 'none' }, sub: 'none' },
            item('unnamed', 'none'),
        ]));

        assert.deepEqual(carried(layoutTree(titled, descriptions, null), (row) => row.titled), [
            ['named', true],
            ['unnamed', false],
        ]);
    });

    it('says whether it can be collapsed, which is whether anything stands inside it', () => {
        assert.deepEqual(carried(layoutTree(tree(), descriptions, null), (row) => row.expanded), [
            ['mega', true],
            ['col', true],
            ['block', true],
            ['link', null],
            ['plain', null],
            ['other', null],
            ['drop1', true],
            ['drop2', true],
            ['drop3', null],
            ['empty', null],
        ]);
    });
});

describe('a part whose parts are collapsed', () => {
    it('is drawn without them, and says it can be opened again', () => {
        const entries = layoutTree(tree(), descriptions, null, new Set(['mega']));

        assert.deepEqual(entries.filter(isRow).map((row) => row.part.id), [
            'mega', 'plain', 'other', 'drop1', 'drop2', 'drop3', 'empty',
        ]);
        assert.equal(entries.filter(isRow).find((row) => row.part.id === 'mega')?.expanded, false);
    });

    it('offers no place inside it while a part is picked up, since nothing inside it is on the screen', () => {
        const entries = layoutTree(tree(), descriptions, 'plain', new Set(['mega']));

        assert.equal(slots(entries).some((slot) => slot.parentId === 'col'), false);
        assert.ok(slotOf(entries, null, 0), 'the places among the parts it stands with are still there');
    });
});

describe('what a row is called', () => {
    const part = (values: Part['values']): Part => ({ id: 'p', kind: 'item', values, children: [], listsChildren: false });

    it('is its title, in the default wording when there is one', () => {
        assert.equal(partTitle(descriptions, part({ t: { de: 'Taschen', '*': 'Bags' } })), 'Bags');
    });

    it('is the first title there is when there is no default one', () => {
        assert.equal(partTitle(descriptions, part({ t: { de: '', fr: 'Sacs' } })), 'Sacs');
    });

    it('is nothing when the part has no title, or its kind has no titles at all', () => {
        assert.equal(partTitle(descriptions, part({ t: {} })), null);
        assert.equal(partTitle(descriptions, { ...part({ t: { '*': 'Bags' } }), kind: 'col' }), null);
        assert.equal(partTitle(descriptions, { ...part({ t: { '*': 'Bags' } }), kind: 'stars' }), null);
    });
});
