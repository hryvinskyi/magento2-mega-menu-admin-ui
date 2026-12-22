/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The two changes a category group's own screen makes to the menu: leaving one of its subcategories out, and putting
 * the links the engine worked out in the group's place.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { hiddenInGroup, replaceWithPart } from './category-group.ts';
import type { NewPart } from './part-shape.ts';
import type { StoredObject, StoredValue } from './stored-values.ts';
import { locate, type Part, type Tree } from './tree.ts';

const GROUP = 'g_col';
const IN_THE_BAR = 'g_bar';

/** A group of the subcategories of category 11 with the overrides given, in a column of a panel and in the bar. */
const tree = (overrides: readonly StoredValue[] = []): Tree => treeOf(storedTree([
    {
        id: 'it1',
        k: 'item',
        link: { k: 'none' },
        sub: 'mega',
        kids: [{
            id: 'col1',
            k: 'col',
            w: 12,
            kids: [{ id: GROUP, k: 'cats', root: { k: 'cat', id: 11 }, ov: overrides }],
        }],
    },
    { id: IN_THE_BAR, k: 'cats', root: { k: 'cat', id: 11 } },
]));

const partOf = (from: Tree, id: string): Part => {
    const found = locate(from.parts, id);
    assert.ok(found !== null);

    return found.part;
};

/** The links the engine answers for the group: one per subcategory it prints, each holding a reference. */
const links: NewPart = {
    kind: 'links',
    values: { t: { '*': 'By style' } },
    parts: [
        { kind: 'link', values: { link: { k: 'cat', id: 20 } }, parts: [] },
        { kind: 'link', values: { t: { '*': 'Clutch bags' }, link: { k: 'cat', id: 21 }, badge: 'New' }, parts: [] },
    ],
};

describe('leaving a subcategory of a group out', () => {
    it('names the category in an entry of its own when the group has none for it', () => {
        const group = partOf(tree([{ cat: { k: 'cat', id: 20 }, t: { '*': 'Totes' } }]), GROUP);

        assert.deepEqual(hiddenInGroup(group, 21, true), [
            { cat: { k: 'cat', id: 20 }, t: { '*': 'Totes' } },
            { cat: { k: 'cat', id: 21 }, hide: true },
        ]);
    });

    it('keeps the title and the badge typed for a category it already has an entry for', () => {
        const group = partOf(tree([{ cat: { k: 'cat', id: 21 }, t: { '*': 'Clutch bags' }, badge: 'New' }]), GROUP);

        assert.deepEqual(hiddenInGroup(group, 21, true), [
            { cat: { k: 'cat', id: 21 }, t: { '*': 'Clutch bags' }, badge: 'New', hide: true },
        ]);
    });

    it('drops the entry of a category put back that nothing else was typed for', () => {
        const group = partOf(tree([{ cat: { k: 'cat', id: 21 }, hide: true }]), GROUP);

        assert.deepEqual(hiddenInGroup(group, 21, false), []);
    });

    it('keeps the entry of a category put back that holds a title of its own', () => {
        const group = partOf(tree([{ cat: { k: 'cat', id: 21 }, t: { '*': 'Clutch bags' }, hide: true }]), GROUP);

        assert.deepEqual(hiddenInGroup(group, 21, false), [
            { cat: { k: 'cat', id: 21 }, t: { '*': 'Clutch bags' } },
        ]);
    });
});

describe('putting the links a group becomes in its place', () => {
    it('keeps the identifier of the group, gives each link one of its own and advances the draft', () => {
        const before = tree();

        const change = replaceWithPart(before, editorDescriptions(), GROUP, links);

        assert.ok(change.ok);
        const block = partOf(change.tree, GROUP);
        assert.ok(block.kind === 'links');
        assert.deepEqual(block.values as StoredObject, { t: { '*': 'By style' } });
        assert.deepEqual(
            block.children.map((link) => [link.id, link.kind, link.values['link']]),
            [
                ['p1', 'link', { k: 'cat', id: 20 }],
                ['p2', 'link', { k: 'cat', id: 21 }],
            ]
        );
        assert.ok(change.tree.revision === before.revision + 1);
        assert.ok(change.tree.nextId.number === 3);
    });

    it('refuses links where the kinds do not let them stand, leaving the menu as it was', () => {
        const before = tree();

        const change = replaceWithPart(before, editorDescriptions(), IN_THE_BAR, links);

        assert.ok(!change.ok);
        assert.ok(change.refusal.code === 'kind-may-not-stand-here');
    });
});
