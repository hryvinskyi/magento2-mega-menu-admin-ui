/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What may open under an item where it stands, and what it needs besides: read from the kinds' descriptions, so a shape
 * of submenu another module brings is offered, and asked for what it requires, without a line here naming it.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { fieldOf, partKind, type KindDescription } from './kind-descriptions.ts';
import type { StoredObject } from './stored-values.ts';
import { missingFields, offeredShapes, standingOf, visibleFields } from './submenu-choice.ts';

const descriptions = editorDescriptions();
const item = partKind(descriptions, 'item');
const subField = item === null ? null : fieldOf(item, 'sub');
if (item === null || subField === null) {
    throw new Error('The fixture has no item with a submenu field.');
}
const offered = (place: 'top' | 'dropdown', depth: number, held: string | null = null): readonly string[] =>
    offeredShapes(descriptions, subField, { place, depth }, held).map((choice) => choice.value);

describe('where an item stands', () => {
    const tree = treeOf(storedTree([
        {
            id: 'bar',
            k: 'item',
            link: { k: 'none' },
            sub: 'drop',
            kids: [{ id: 'inner', k: 'item', link: { k: 'none' }, sub: 'none' }],
        },
    ]));

    it('is the bar, with nothing above it, for an item of the bar', () => {
        assert.deepEqual(standingOf(descriptions, tree.parts, 'bar'), { place: 'top', depth: 0 });
    });

    it('is the dropdown its parent opens, one part deep, for an item inside an item', () => {
        assert.deepEqual(standingOf(descriptions, tree.parts, 'inner'), { place: 'dropdown', depth: 1 });
    });

    it('is nowhere for a part the tree does not have', () => {
        assert.equal(standingOf(descriptions, tree.parts, 'gone'), null);
    });
});

describe('what may open under an item', () => {
    it('is everything the description names, for an item of the bar', () => {
        assert.deepEqual(offered('top', 0), ['none', 'drop', 'mega', 'tabs']);
    });

    it('is nothing or a dropdown for an item standing in a dropdown, because a panel and tabs open from the bar alone', () => {
        assert.deepEqual(offered('dropdown', 1), ['none', 'drop']);
    });

    it('is nothing but nothing once the dropdowns are as deep as they open', () => {
        assert.deepEqual(offered('dropdown', 3), ['none']);
        assert.deepEqual(offered('dropdown', 2), ['none', 'drop'], 'one level above that, a dropdown still opens');
    });

    it('keeps the shape the item holds, offered or not, so the form never shows a value it cannot name', () => {
        assert.deepEqual(offered('dropdown', 1, 'mega'), ['none', 'drop', 'mega']);
    });

    it('is every shape when the place of the item is not known', () => {
        assert.deepEqual(offeredShapes(descriptions, subField, null, null).map((choice) => choice.value), ['none', 'drop', 'mega', 'tabs']);
    });
});

describe('what a shape of submenu needs from the item before it can open', () => {
    it('is the fields it names that the item does not hold whole', () => {
        assert.deepEqual(missingFields(descriptions, item, { sub: 'none' }, 'tabs').map((missing) => missing.name), ['src']);
        assert.deepEqual(missingFields(descriptions, item, { sub: 'none', src: { k: 'cat' } }, 'tabs').map((missing) => missing.name), ['src']);
    });

    it('is nothing once the item holds them whole, and nothing for a shape that needs none', () => {
        assert.deepEqual(missingFields(descriptions, item, { sub: 'none', src: { k: 'cat', id: 3 } }, 'tabs'), []);
        assert.deepEqual(missingFields(descriptions, item, { sub: 'none' }, 'mega'), []);
    });
});

describe('which fields of an item are shown', () => {
    const shown = (values: StoredObject, shape: string): readonly string[] =>
        visibleFields(descriptions, item, values, shape).map((one) => one.name);

    it('leaves out a field only another shape needs, until that shape is the one that opens or the field holds a value', () => {
        assert.ok(!shown({}, 'mega').includes('src'));
        assert.ok(shown({}, 'tabs').includes('src'));
        assert.ok(shown({ src: { k: 'root' } }, 'mega').includes('src'));
    });

    it('keeps every field of a part that opens nothing, whatever a shape of submenu names its own required field', () => {
        const opensNothing: KindDescription = { ...item, code: 'products', submenuField: null, fields: item.fields.filter((one) => one.name !== 'sub') };

        assert.ok(visibleFields(descriptions, opensNothing, {}, null).some((one) => one.name === 'src'));
    });

    it('keeps every field no shape asks for', () => {
        assert.deepEqual(shown({}, 'mega'), ['t', 'link', 'sub', 'w', 'badge', 'hl', 'cond', 'hide']);
    });
});
