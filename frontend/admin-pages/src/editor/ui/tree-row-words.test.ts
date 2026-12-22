/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a row of the tree reads: the name a part is called by there, and the quieter word after it that says what the
 * part opens, how wide it is, or what kind of part it is.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions } from '../../test/editor-fixtures.ts';
import { testPage } from '../../test/editor-harness.tsx';
import { linkedIn } from '../domain/linked-things.ts';
import type { Descriptions, FieldDescription, KindDescription } from '../domain/kind-descriptions.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import type { Part } from '../domain/tree.ts';
import { rowName, rowSub } from './tree-row-words.ts';

const { t } = testPage().translator;

/** The shop's kinds with the engine's labels, and the kinds of blocks that stand in a column. */
const descriptions: Descriptions = (() => {
    const kinds = editorDescriptions();
    const field = (name: string, type: FieldDescription['type']): FieldDescription => ({
        name, label: name, type, required: false, maxLength: null, minimum: null, maximum: null,
        choices: [], referenceKinds: [], fields: [], keyField: null,
    });
    const block = (code: string, label: string, fields: readonly FieldDescription[]): KindDescription => ({
        code, label, fields, places: ['column'], placeOfChildren: null, submenuField: null,
        startingValues: {}, startingChildren: [],
    });
    const labelled: Readonly<Record<string, string>> = {
        item: 'An item', col: 'Column', cats: 'Subcategories of a category', links: 'Links', products: 'Products',
    };

    return {
        ...kinds,
        parts: [
            ...kinds.parts.map((kind) => ({ ...kind, label: labelled[kind.code] ?? kind.label })),
            block('banner', 'Banner', [field('t', 'titles')]),
        ],
        submenus: [...kinds.submenus, { code: 'future', label: 'A shape from a newer engine', places: ['top'], maxDepth: null, requiredFields: [], placeOfChildren: null, startingParts: [] }],
    };
})();

const linked = linkedIn([
    { storeId: 1, reference: { k: 'cat', id: 11 }, name: 'Bags', address: null, products: 92 },
], [1]);

const part = (kind: string, values: StoredObject = {}, children: readonly Part[] = []): Part =>
    ({ id: `p_${kind}`, kind, values, children, listsChildren: children.length > 0 });

describe('the name of a category group in the tree', () => {
    it('is its own title when it has one', () => {
        assert.equal(rowName(t, descriptions, part('cats', { t: { '*': 'Shop by room' }, root: { k: 'root' } }), linked), 'Shop by room');
    });

    it('says the categories are added later when it holds the top-level ones the bar has no item for', () => {
        assert.equal(rowName(t, descriptions, part('cats', { root: { k: 'root' }, rest: true }), linked), t('editor.tree.group.rest'));
    });

    it('is the catalogue\'s top level while no item of the bar takes a category out of it', () => {
        const later = part('cats', { root: { k: 'root' }, rest: true });
        const inBar = (...beside: readonly Part[]) => rowName(t, descriptions, later, linked, null, [later, ...beside]);

        assert.equal(inBar(part('item', { link: { k: 'url', u: '/gifts' } })), t('editor.tree.group.top'));
        assert.equal(inBar(part('item', { link: { k: 'cat', id: 11 } })), t('editor.tree.group.rest'));
    });

    it('is the subcategories of the category it is over, by that category\'s name', () => {
        assert.equal(
            rowName(t, descriptions, part('cats', { root: { k: 'cat', id: 11 } }), linked),
            t('editor.tree.group.of', 'Bags')
        );
    });

    it('is the catalogue\'s top level when it is over no category', () => {
        assert.equal(rowName(t, descriptions, part('cats', { root: { k: 'root' } }), linked), t('editor.tree.group.top'));
    });

    it('is the subcategories of each tab when it is over the category of the tab it stands in', () => {
        assert.equal(rowName(t, descriptions, part('cats', { root: { k: 'tab' } }), linked), t('editor.tree.group.tab'));
    });

    it('is its kind\'s name when the category it is over has no name known', () => {
        assert.equal(
            rowName(t, descriptions, part('cats', { root: { k: 'cat', id: 99 } }), linked),
            'Subcategories of a category'
        );
    });
});

describe('the name of a column in the tree', () => {
    it('lists what it holds, each block by its title or by its kind', () => {
        const column = part('col', { w: 4 }, [
            part('links', { t: { '*': 'By style' } }),
            part('products'),
        ]);

        assert.equal(rowName(t, descriptions, column, linked), 'By style, Products');
    });

    it('says it is empty when it holds nothing', () => {
        assert.equal(rowName(t, descriptions, part('col', { w: 12 }), linked), t('editor.tree.column.empty'));
    });
});

describe('the name of any other part in the tree', () => {
    it('is the one every pane calls it by', () => {
        assert.equal(rowName(t, descriptions, part('item', { link: { k: 'cat', id: 11 } }), linked), 'Bags');
    });
});

describe('what follows the name of a row', () => {
    it('is what an item opens, worded short', () => {
        assert.deepEqual(
            ['drop', 'mega', 'tabs'].map((sub) => rowSub(t, descriptions, part('item', { link: { k: 'none' }, sub }))),
            [t('editor.tree.sub.drop'), t('editor.tree.sub.mega'), t('editor.tree.sub.tabs')]
        );
    });

    it('is nothing for an item that opens nothing', () => {
        assert.equal(rowSub(t, descriptions, part('item', { link: { k: 'none' }, sub: 'none' })), '');
    });

    it('is the submenu\'s own name when it is a shape this screen has no short word for', () => {
        assert.equal(rowSub(t, descriptions, part('item', { link: { k: 'none' }, sub: 'future' })), 'A shape from a newer engine');
    });

    it('is the width of a column among twelve', () => {
        assert.equal(rowSub(t, descriptions, part('col', { w: 3 })), t('editor.tree.column.width', 3));
    });

    it('is nothing for a category group nobody titled, whose name already says what it is', () => {
        assert.equal(rowSub(t, descriptions, part('cats', { root: { k: 'root' } })), '');
    });

    it('is the kind of a block somebody titled, so the title is not mistaken for what it is', () => {
        assert.equal(rowSub(t, descriptions, part('banner', { t: { '*': 'Autumn' } })), 'Banner');
    });

    it('is nothing for a block nobody titled', () => {
        assert.equal(rowSub(t, descriptions, part('banner')), '');
    });

    it('is the source of the products of a Products block, titled or not', () => {
        assert.deepEqual(
            ['new', 'sale', 'best'].map((src) => rowSub(t, descriptions, part('products', { src }))),
            [
                t('editor.tree.products', t('editor.tree.source.new')),
                t('editor.tree.products', t('editor.tree.source.sale')),
                t('editor.tree.products', t('editor.tree.source.best')),
            ]
        );
    });

    it('is the kind of a Products block whose source this screen has no word for', () => {
        assert.equal(rowSub(t, descriptions, part('products', { src: 'rated' })), 'Products');
    });
});
