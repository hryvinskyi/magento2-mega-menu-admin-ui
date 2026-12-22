/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The blocks of a panel: which kinds a column or a panel offers, where a new one is put, and what it starts with.
 *
 * Every answer here is read from the descriptions, so a place is proven through the model's own insertion: the place
 * these functions name is the place the model puts the part in.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { appendInsertion, blockDefaults, offeredKinds, referencesFromAbove, unstartedFields } from './blocks.ts';
import type { Catalogue } from './catalogue-rows.ts';
import { partKind, type Descriptions, type FieldDescription, type KindDescription } from './kind-descriptions.ts';
import type { StoredValue } from './stored-values.ts';
import { locate, type Part, type Tree } from './tree.ts';
import { insertPart } from './tree-moves.ts';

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

const field = (name: string, type: FieldDescription['type'], required: boolean): FieldDescription => ({
    name,
    label: name,
    type,
    required,
    maxLength: null,
    minimum: null,
    maximum: null,
    choices: [],
    referenceKinds: [],
    fields: [],
    keyField: null,
});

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

        assert.deepEqual(codes(offeredKinds(withSeventh, part(panel(), 'colA'))), ['cats', 'links', 'products', 'video']);
        assert.deepEqual(codes(offeredKinds(descriptions, part(panel(), 'colA'))), ['cats', 'links', 'products']);
    });

    it('are the columns for the part that opens a panel, and nothing for a part that holds no list of these', () => {
        assert.deepEqual(codes(offeredKinds(descriptions, part(panel(), 'it1'))), ['col']);
        assert.deepEqual(offeredKinds(descriptions, part(panel(), 'it2')), []);
        assert.deepEqual(offeredKinds(descriptions, part(panel(), 'b1')), [], 'links stand inside a block, which no list here draws');
    });
});

describe('the fields a new part of a kind leaves to the person', () => {
    const banner: KindDescription = {
        code: 'banner',
        label: 'Banner',
        fields: [
            field('img', 'shownPicture', true),
            field('t', 'titles', false),
            field('cta', 'text', true),
            field('kicker', 'text', false),
        ],
        places: ['column'],
        placeOfChildren: null,
        submenuField: null,
        startingValues: { cta: 'Shop now' },
        startingChildren: [],
    };

    it('are the required fields its starting values do not fill', () => {
        assert.deepEqual(unstartedFields(descriptions, banner).map((field) => field.name), ['img']);
    });

    it('are none for a kind that starts whole', () => {
        assert.deepEqual(unstartedFields(descriptions, { ...banner, startingValues: { cta: 'Shop now', img: { file: 'a.jpg', w: 280, h: 350 } } }), []);
    });
});

describe('what a new block leads to', () => {
    const under = (link: StoredValue): Tree => treeOf(storedTree([
        { id: 'it1', k: 'item', link, sub: 'mega', kids: [{ id: 'colA', k: 'col', w: 12, kids: [] }] },
    ]));
    const cats = (): KindDescription => {
        const kind = partKind(descriptions, 'cats');
        assert.ok(kind !== null);

        return kind;
    };

    it('is the category the item it stands under links to, in a reference that accepts a category', () => {
        assert.deepEqual(referencesFromAbove(descriptions, under({ k: 'cat', id: 11 }).parts, 'colA', cats()), { root: { k: 'cat', id: 11 } });
    });

    it('is left to the kind when nothing above leads to what its references accept', () => {
        assert.deepEqual(referencesFromAbove(descriptions, under({ k: 'cms', id: 'help' }).parts, 'colA', cats()), {});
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

    it('carries the values it is added with', () => {
        assert.deepEqual(
            appendInsertion(panel().parts, 'colB', 'banner', { img: { file: 'a.jpg', w: 280, h: 350 } }),
            { kind: 'banner', parentId: 'colB', index: 0, values: { img: { file: 'a.jpg', w: 280, h: 350 } } }
        );
    });

    it('is not placed in a part the tree does not have', () => {
        assert.equal(appendInsertion(panel().parts, 'nowhere', 'links'), null);
    });
});

describe('a column added to a panel', () => {
    const rows: readonly (readonly [string, readonly number[], number])[] = [
        ['the whole row of a panel with no column', [], 12],
        ['what the columns before it leave of the row', [3, 4], 5],
        ['two of twelve where less is left, since a narrower one holds nothing', [6, 5], 2],
    ];
    for (const [what, widths, width] of rows) {
        it(`takes ${what}`, () => {
            const from = treeOf(storedTree([{
                id: 'it1', k: 'item', link: { k: 'none' }, sub: 'mega',
                kids: widths.map((w, at) => ({ id: `c${String(at)}`, k: 'col', w, kids: [] })),
            }]));
            const kind = partKind(descriptions, 'col');
            assert.ok(kind !== null);

            assert.deepEqual(blockDefaults(descriptions, from.parts, 'it1', kind, null), { w: width });
        });
    }
});

describe('what a new block starts with', () => {
    const filter: KindDescription = {
        code: 'filter',
        label: 'Filter links',
        fields: [
            field('t', 'titles', false),
            field('attr', 'text', true),
            { ...field('cat', 'reference', true), referenceKinds: ['cat', 'tab'] },
            field('show', 'choice', false),
        ],
        places: ['column'],
        placeOfChildren: null,
        submenuField: null,
        startingValues: {},
        startingChildren: [],
    };
    const row = (id: number, parentId: number) =>
        ({ id, parentId, level: 2, name: `Category ${String(id)}`, ownName: false, products: 1, active: true, tabEligible: true });
    const catalogue: Catalogue = {
        categories: [row(4, 2), row(5, 2), row(51, 5)],
        pages: [],
        attributes: [{ code: 'size', label: 'Size', heading: 'By size' }, { code: 'color', label: 'Colour', heading: 'By colour' }],
    };
    const holding = (item: Record<string, StoredValue>): Tree => treeOf(storedTree([
        { id: 'it1', k: 'item', sub: 'mega', ...item, kids: [{ id: 'colA', k: 'col', w: 12, kids: [] }] },
    ]));
    const starts = (item: Record<string, StoredValue>, kind: KindDescription, shop: Catalogue = catalogue) =>
        blockDefaults(descriptions, holding(item).parts, 'colA', kind, shop);
    const kindOf = (code: string): KindDescription => {
        const kind = partKind(descriptions, code);
        assert.ok(kind !== null);

        return kind;
    };

    it('is the shop’s colours as swatches under their own heading, over the category of the item', () => {
        assert.deepEqual(
            starts({ link: { k: 'cat', id: 4 } }, filter),
            { cat: { k: 'cat', id: 4 }, attr: 'color', show: 'swatches', t: { '*': 'By colour' } }
        );
    });

    it('is the first attribute as links in a shop with no colours', () => {
        const sizes = { ...catalogue, attributes: [{ code: 'size', label: 'Size', heading: 'By size' }] };

        assert.deepEqual(
            starts({ link: { k: 'cat', id: 4 } }, filter, sizes),
            { cat: { k: 'cat', id: 4 }, attr: 'size', show: 'links', t: { '*': 'By size' } }
        );
    });

    it('is over the first category with subcategories where the item leads to none, or to one a group would be empty over', () => {
        const branch = { k: 'cat', id: 5 };

        assert.deepEqual(starts({ link: { k: 'url', u: '/a' } }, kindOf('products')), { cat: branch });
        assert.deepEqual(starts({ link: { k: 'cat', id: 4 } }, kindOf('products')), { cat: { k: 'cat', id: 4 } });
        assert.deepEqual(starts({ link: { k: 'cat', id: 4 } }, kindOf('cats')), { root: branch });
    });

    it('is over the nearest category above a last one, and never first over one with nothing to buy under it', () => {
        const empty = { ...row(71, 7), tabEligible: false };
        const shop = { ...catalogue, categories: [row(7, 2), empty, row(8, 2), row(81, 8), row(9, 2), row(91, 9), row(911, 91)] };

        assert.deepEqual(starts({ link: { k: 'cat', id: 911 } }, kindOf('cats'), shop), { root: { k: 'cat', id: 91 } });
        assert.deepEqual(starts({ link: { k: 'url', u: '/a' } }, kindOf('cats'), shop), { root: { k: 'cat', id: 8 } });
    });

    it('links into the first page below a landing category that lists products, and into the landing one where none does', () => {
        const landing = { ...row(5, 2), products: 0 };
        const shop = { ...catalogue, categories: [landing, { ...row(51, 5), products: 0 }, row(511, 51), { ...row(6, 2), products: 0 }] };
        const over = (id: number) => starts({ link: { k: 'cat', id } }, filter, shop)['cat'];

        assert.deepEqual([over(5), over(6)], [{ k: 'cat', id: 511 }, { k: 'cat', id: 6 }]);
        assert.deepEqual(starts({ link: { k: 'none' } }, filter, shop)['cat'], { k: 'cat', id: 511 });
        assert.deepEqual(starts({ link: { k: 'cat', id: 5 } }, kindOf('products'), shop), { cat: { k: 'cat', id: 5 } });
    });

    it('is over the category of the open tab under an item that opens tabs', () => {
        assert.deepEqual(starts({ link: { k: 'cat', id: 5 }, sub: 'tabs', src: { k: 'cat', id: 5 } }, kindOf('products')), { cat: { k: 'tab' } });
    });
});
