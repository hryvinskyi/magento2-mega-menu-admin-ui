/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Setting the own design of a part: the whole design replaces the part's `ds` in one change, together with the
 * highlight when the change says so, so a choice that moves two fields never leaves the tree between them. Only a
 * part whose kind describes a design takes one, and a design that leaves nothing out takes `ds` out of the part.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import type { Descriptions, FieldDescription } from './kind-descriptions.ts';
import { setPartDesign } from './part-design.ts';
import { locate, type Part } from './tree.ts';

const colour: FieldDescription = {
    name: 'c',
    label: 'Its own colour',
    type: 'colour',
    required: false,
    maxLength: null,
    minimum: null,
    maximum: null,
    choices: [],
    referenceKinds: [],
    fields: [],
    keyField: null,
};

/** The shop's kinds, the item and the column describing a design and the link describing none. */
function described(): Descriptions {
    const base = editorDescriptions();

    return {
        ...base,
        parts: base.parts.map((kind) => (kind.code === 'item' || kind.code === 'col' ? { ...kind, designFields: [colour] } : kind)),
    };
}

const tree = () => treeOf(storedTree([
    { id: 'it1', k: 'item', link: { k: 'none' }, sub: 'none', hl: true, ds: { c: '#111111' } },
    { id: 'it2', k: 'item', link: { k: 'none' }, sub: 'none' },
    { id: 'lk1', k: 'link', link: { k: 'url', u: '/sale' } },
    { id: 'ghost', k: 'stars' },
]));

const partOf = (from: ReturnType<typeof tree>, id: string): Part => {
    const found = locate(from.parts, id);
    assert.ok(found !== null, `the tree holds ${id}`);

    return found.part;
};

describe('setting the own design of a part', () => {
    it('replaces the part’s `ds` and counts as a change of the tree', () => {
        const before = tree();
        const change = setPartDesign(before, described(), { partId: 'it2', design: { r: 999 } });
        assert.ok(change.ok);
        assert.deepEqual(partOf(change.tree, 'it2').values['ds'], { r: 999 });
        assert.equal(change.tree.revision, before.revision + 1);
    });

    it('takes `ds` out of the part when the design is empty, and leaves its other fields', () => {
        const change = setPartDesign(tree(), described(), { partId: 'it1', design: {} });
        assert.ok(change.ok);
        assert.equal('ds' in partOf(change.tree, 'it1').values, false);
        assert.equal(partOf(change.tree, 'it1').values['hl'], true);
    });

    it('sets the highlight in the same change when it is named, and leaves it when it is not', () => {
        const named = setPartDesign(tree(), described(), { partId: 'it1', design: {}, highlighted: false });
        assert.ok(named.ok);
        assert.equal(partOf(named.tree, 'it1').values['hl'], false);
        const unnamed = setPartDesign(tree(), described(), { partId: 'it1', design: { r: 6 } });
        assert.ok(unnamed.ok);
        assert.equal(partOf(unnamed.tree, 'it1').values['hl'], true);
    });

    it('is no change at all for a design the part already holds', () => {
        const before = tree();
        const change = setPartDesign(before, described(), { partId: 'it1', design: { c: '#111111' } });
        assert.ok(change.ok);
        assert.ok(change.tree === before, 'the very same tree');
    });

    it('is refused for a part the tree does not have, a kind that is not described, and a kind with no design', () => {
        const refusal = (partId: string) => {
            const change = setPartDesign(tree(), described(), { partId, design: { r: 6 } });
            assert.ok(!change.ok);

            return change.refusal.code;
        };
        assert.equal(refusal('nobody'), 'no-such-part');
        assert.equal(refusal('ghost'), 'kind-not-described');
        assert.equal(refusal('lk1'), 'field-not-described');
    });

    it('is refused for a highlight on a kind that has no such field', () => {
        const change = setPartDesign(tree(), described(), { partId: 'it2', design: {}, highlighted: true });
        const column = setPartDesign(
            treeOf(storedTree([{ id: 'it3', k: 'item', link: { k: 'none' }, sub: 'mega', kids: [{ id: 'c1', k: 'col', w: 12 }] }])),
            described(),
            { partId: 'c1', design: { r: 6 }, highlighted: true }
        );
        assert.ok(change.ok, 'an item has the field');
        assert.ok(!column.ok);
        assert.equal(column.refusal.code, 'field-not-described');
    });
});
