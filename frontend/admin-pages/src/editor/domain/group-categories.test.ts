/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The categories a group of subcategories brings into the menu, worked out from the shop's catalogue by the rules the
 * group's own fields set: which category it is over, what it leaves out, in what order it lists them and how many.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import type { Catalogue } from './catalogue-rows.ts';
import { categoriesOfGroup, categoriesUsedBy } from './group-categories.ts';
import type { StoredValue } from './stored-values.ts';
import type { Part } from './tree.ts';

const catalogue: Catalogue = {
    categories: [
        { id: 3, parentId: 2, level: 1, name: 'Bags', products: 12, active: true, ownName: false, tabEligible: true, included: true },
        { id: 4, parentId: 3, level: 2, name: 'Totes', products: 24, active: true, ownName: false, tabEligible: true, included: true },
        { id: 5, parentId: 3, level: 2, name: 'Satchels', products: 0, active: true, ownName: false, tabEligible: false, included: true },
        { id: 6, parentId: 3, level: 2, name: 'Backpacks', products: 13, active: false, ownName: false, tabEligible: false, included: true },
        { id: 7, parentId: 3, level: 2, name: 'Belt bags', products: 10, active: true, ownName: false, tabEligible: true, included: true },
        { id: 8, parentId: 2, level: 1, name: 'Sale', products: 22, active: true, ownName: false, tabEligible: true, included: true },
        { id: 9, parentId: 4, level: 3, name: 'Canvas', products: 3, active: true, ownName: false, tabEligible: true, included: true },
    ],
    pages: [],
};

const groupOf = (values: Record<string, StoredValue> = {}): Part => {
    const tree = treeOf(storedTree([{ id: 'g', k: 'cats', root: { k: 'cat', id: 3 }, ...values }]));
    const part = tree.parts[0];
    assert.ok(part !== undefined);

    return part;
};

const namesOf = (group: Part, used: readonly number[] = []): readonly string[] =>
    categoriesOfGroup(catalogue, group, used).map((category) => category.name);

describe('the categories a group brings', () => {
    it('are the subcategories of the category it is over, in the order the catalogue lists them, with what each holds', () => {
        const brought = categoriesOfGroup(catalogue, groupOf(), []);

        assert.deepEqual(brought.map((one) => [one.id, one.name, one.products, one.below]), [
            [4, 'Totes', 24, 1],
            [5, 'Satchels', 0, 0],
            [7, 'Belt bags', 10, 0],
        ]);
    });

    it('are the top level of the catalogue when the group is over the store view’s root', () => {
        assert.deepEqual(namesOf(groupOf({ root: { k: 'root' } })), ['Bags', 'Sale']);
    });

    it('are the top level of the catalogue too when the group is over nothing at all', () => {
        const bare = treeOf(storedTree([{ id: 'g', k: 'cats' }])).parts[0];
        assert.ok(bare !== undefined);

        assert.deepEqual(categoriesOfGroup(catalogue, bare, []).map((category) => category.name), ['Bags', 'Sale']);
    });

    it('are none when the group is over the category of a tab, which only a tab has', () => {
        assert.deepEqual(namesOf(groupOf({ root: { k: 'tab' } })), []);
    });

    it('leave out a category the catalogue switched off', () => {
        assert.equal(namesOf(groupOf()).includes('Backpacks'), false);
    });

    it('leave out the categories an item of the bar leads to only when the group asks for the rest', () => {
        assert.deepEqual(namesOf(groupOf(), [4]), ['Totes', 'Satchels', 'Belt bags']);
        assert.deepEqual(namesOf(groupOf({ rest: true }), [4]), ['Satchels', 'Belt bags']);
    });

    it('leave out the category the group is told to leave out', () => {
        const group = groupOf({ ov: [{ cat: { k: 'cat', id: 5 }, hide: true }] });

        assert.deepEqual(namesOf(group), ['Totes', 'Belt bags']);
    });

    it('apply menu inclusion before the limit and use branch stock only when hiding empty categories', () => {
        const categories = catalogue.categories.map(one => ({ ...one, included: one.id !== 4, tabEligible: one.id === 5 }));
        const items = (hideEmpty: boolean) => categoriesOfGroup({ categories, pages: [] }, groupOf({ hideEmpty, max: 2 }), [])
            .map(one => [one.name, one.products]);
        assert.deepEqual(items(false), [['Satchels', 0], ['Belt bags', 10]]);
        assert.deepEqual(items(true), [['Satchels', 0]]);
    });

    it('leave out a category with nothing to buy only when the group asks', () => {
        assert.deepEqual(namesOf(groupOf({ hideEmpty: true })), ['Totes', 'Belt bags']);
    });

    it('keep a category with nothing of its own when something to buy stands below it, for a group that leaves out the empty', () => {
        const nested: Catalogue = {
            categories: [
                { id: 3, parentId: 2, level: 1, name: 'Men', products: 0, active: true, ownName: false, tabEligible: true, included: true },
                { id: 4, parentId: 3, level: 2, name: 'Tops', products: 0, active: true, ownName: false, tabEligible: true, included: true },
                { id: 5, parentId: 4, level: 3, name: 'Tees', products: 30, active: true, ownName: false, tabEligible: true, included: true },
                { id: 6, parentId: 2, level: 1, name: 'Gear', products: 0, active: true, ownName: false, tabEligible: false, included: true },
            ],
            pages: [],
        };

        assert.deepEqual(
            categoriesOfGroup(nested, groupOf({ root: { k: 'root' }, hideEmpty: true }), []).map((category) => category.name),
            ['Men']
        );
    });

    it('are listed in the order the group asks, and no more of them than it shows', () => {
        assert.deepEqual(namesOf(groupOf({ sort: 'name' })), ['Belt bags', 'Satchels', 'Totes']);
        assert.deepEqual(namesOf(groupOf({ sort: 'count' })), ['Totes', 'Belt bags', 'Satchels']);
        assert.deepEqual(namesOf(groupOf({ max: 2 })), ['Totes', 'Satchels']);
    });

    it('go by the title the group typed for them, which also decides the order by name', () => {
        const group = groupOf({ sort: 'name', ov: [{ cat: { k: 'cat', id: 4 }, t: { '*': 'Aardvark' } }] });

        assert.deepEqual(namesOf(group), ['Aardvark', 'Belt bags', 'Satchels']);
    });
});

describe('the categories the items of a list lead to', () => {
    it('are the categories of the items that lead to one, and not of a group, whose root is not a place it leads to', () => {
        const tree = treeOf(storedTree([
            { id: 'a', k: 'item', t: { '*': 'Bags' }, link: { k: 'cat', id: 3 }, sub: 'none' },
            { id: 'b', k: 'item', t: { '*': 'About' }, link: { k: 'cms', id: 'about-us' }, sub: 'none' },
            { id: 'c', k: 'cats', root: { k: 'cat', id: 8 } },
        ]));

        assert.deepEqual(categoriesUsedBy(editorDescriptions(), tree.parts), [3]);
    });
});
