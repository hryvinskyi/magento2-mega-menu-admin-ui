/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The kind of submenu of an item changed: what the new one starts with, what it keeps of what the item held, and
 * what leaves the menu. The shapes and what each starts with are the engine's own, as the fixture publishes them.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import type { Catalogue, CatalogueCategory } from './catalogue-rows.ts';
import { subtreeRefusal } from './containment.ts';
import { isComplete } from './field-values.ts';
import { partKind, type Descriptions } from './kind-descriptions.ts';
import type { StoredObject } from './stored-values.ts';
import { submenuChoice, switchSubmenu, takenOut } from './submenu-switch.ts';
import { printTree } from './tree-document.ts';
import { locate, partIds, type Part, type Tree } from './tree.ts';

const descriptions: Descriptions = editorDescriptions();

const category = (id: number, name: string, parentId = 2, active = true): CatalogueCategory => ({
    id, parentId, level: parentId === 2 ? 2 : 3, name, ownName: false, products: 4, active, tabEligible: active,
});

const CATALOGUE: Catalogue = {
    categories: [
        category(3, 'New in'),
        category(4, 'Care'),
        category(41, 'Retired', 4, false),
        category(5, 'Bags'),
        category(51, 'Totes', 5),
        category(6, 'Shoes'),
        category(61, 'Boots', 6),
    ],
    pages: [],
};

const NO_BRANCHES: Catalogue = { categories: [category(3, 'New in')], pages: [] };

const of = (id: number): StoredObject => ({ k: 'cat', id });

/** A menu of one item, with the parts it holds. */
const menu = (item: StoredObject): Tree => treeOf(storedTree([{ id: 'it', k: 'item', ...item }]));

/** The menu after the item's submenu was changed, and the item in it. */
function switched(from: Tree, shape: string, catalogue: Catalogue | null = CATALOGUE, kinds = descriptions): { tree: Tree; item: StoredObject } {
    const held = locate(from.parts, 'it')?.part;
    assert.ok(held);
    const choice = submenuChoice(kinds, catalogue, from.parts, held, shape);
    const change = switchSubmenu(from, kinds, 'it', choice);
    assert.ok(change.ok);
    const printed = printTree(change.tree)['kids'];
    assert.ok(Array.isArray(printed));
    const item: unknown = printed[0];
    assert.ok(typeof item === 'object' && item !== null);

    return { tree: change.tree, item: Object.fromEntries(Object.entries(item)) };
}

const HEADED = { t: { '*': 'Categories' }, hideEmpty: true, viewAll: true };

describe('what an item starts with when its submenu is chosen', () => {
    const rows: readonly (readonly [string, StoredObject, string, StoredObject])[] = [
        [
            'a panel: the subcategories of its category in a narrow column, and a wide one beside it',
            { link: of(5), sub: 'none' },
            'mega',
            { sub: 'mega', kids: [
                { id: 'p1', k: 'col', w: 3, kids: [{ id: 'p2', k: 'cats', ...HEADED, root: of(5) }] },
                { id: 'p3', k: 'col', w: 9, kids: [] },
            ] },
        ],
        [
            'a panel where its category has no subcategories: the same two columns, empty',
            { link: of(4), sub: 'none' },
            'mega',
            { sub: 'mega', kids: [{ id: 'p1', k: 'col', w: 3, kids: [] }, { id: 'p2', k: 'col', w: 9, kids: [] }] },
        ],
        [
            'a dropdown: the subcategories of its category',
            { link: of(5), sub: 'none' },
            'drop',
            { sub: 'drop', kids: [{ id: 'p1', k: 'cats', hideEmpty: true, root: of(5) }] },
        ],
        [
            'a dropdown where it leads to no category: nothing',
            { link: { k: 'url', u: '/sale' }, sub: 'none' },
            'drop',
            { sub: 'drop', kids: [] },
        ],
        [
            'tabs: one for each subcategory of its category, with products of the open tab',
            { link: of(6), sub: 'none' },
            'tabs',
            { sub: 'tabs', src: of(6), kids: [
                { id: 'p1', k: 'col', w: 12, kids: [{ id: 'p2', k: 'products', src: 'new', cat: { k: 'tab' }, n: 4 }] },
            ] },
        ],
    ];
    for (const [what, item, shape, expected] of rows) {
        it(`is ${what}`, () => {
            const { id: _id, k: _k, link, ...rest } = switched(menu(item), shape).item;

            assert.deepEqual(rest, expected);
            assert.deepEqual(link, item['link']);
        });
    }

    it('is tabs of the first category that has subcategories where its own has none, and of the top level where none has', () => {
        assert.deepEqual(switched(menu({ link: of(4), sub: 'none' }), 'tabs').item['src'], of(5));
        assert.deepEqual(switched(menu({ link: of(3), sub: 'none' }), 'tabs', NO_BRANCHES).item['src'], { k: 'root' });
    });

    it('is the group of its category even before the catalogue is read, since the engine leaves an empty one out', () => {
        assert.deepEqual(
            switched(menu({ link: of(5), sub: 'none' }), 'drop', null).item['kids'],
            [{ id: 'p1', k: 'cats', hideEmpty: true, root: of(5) }]
        );
    });
});

describe('an item that leads nowhere and is to open nothing', () => {
    it('leads to the first category no item leads to yet, because it would do nothing at all', () => {
        const from = treeOf(storedTree([
            { id: 'it', k: 'item', t: { '*': 'More' }, link: { k: 'none' }, sub: 'drop' },
            { id: 'other', k: 'item', link: of(3), sub: 'none' },
        ]));

        const { item } = switched(from, 'none');

        assert.deepEqual([item['sub'], item['link'], item['t']], ['none', of(4), { '*': 'More' }]);
    });
});

describe('what the item held', () => {
    const PANEL: StoredObject = { link: of(5), sub: 'mega', kids: [
        { id: 'colA', k: 'col', w: 6, kids: [{ id: 'b1', k: 'links', t: { '*': 'Help' }, kids: [] }] },
        { id: 'colB', k: 'col', w: 6, kids: [] },
    ] };
    const kidsOf = (tree: Tree): readonly string[] => (locate(tree.parts, 'it')?.part.children ?? []).map((part) => part.id);
    const outOf = (from: Tree, to: Tree): readonly string[] => takenOut(from, to, 'it').map((part) => part.id);

    it('stays where the new submenu can hold it, and the new one then starts with nothing of its own', () => {
        const wide: Descriptions = {
            ...descriptions,
            submenus: descriptions.submenus.map((shape) => (shape.code === 'drop' ? { ...shape, placeOfChildren: 'panel' } : shape)),
        };
        const from = menu(PANEL);

        const { tree } = switched(from, 'drop', CATALOGUE, wide);

        assert.deepEqual(kidsOf(tree), ['colA', 'colB']);
        assert.deepEqual(outOf(from, tree), []);
    });

    const leaving: readonly (readonly [string, StoredObject, string, readonly string[]])[] = [
        ['columns, which stand in no dropdown', PANEL, 'drop', ['colA', 'colB']],
        ['everything, where nothing opens any more', PANEL, 'none', ['colA', 'colB']],
        ['columns made for one panel, which would repeat in every tab', PANEL, 'tabs', ['colA', 'colB']],
        ['columns made for tabs, which speak of the open tab', { ...PANEL, sub: 'tabs', src: of(5) }, 'mega', ['colA', 'colB']],
        [
            'items, which stand in no panel',
            { link: of(4), sub: 'drop', kids: [{ id: 'sub', k: 'item', link: of(5), sub: 'none' }] },
            'mega',
            ['sub'],
        ],
    ];
    for (const [what, item, shape, out] of leaving) {
        it(`leaves the menu: ${what}`, () => {
            const from = menu(item);
            const { tree } = switched(from, shape);

            assert.deepEqual(outOf(from, tree), out);
            assert.deepEqual(partIds(tree).filter((id) => out.includes(id)), []);
        });
    }
});

describe('a menu after any change of a submenu', () => {
    const BAR = treeOf(storedTree([
        { id: 'plain', k: 'item', link: of(5), sub: 'none' },
        { id: 'nowhere', k: 'item', t: { '*': 'More' }, link: { k: 'none' }, sub: 'drop', kids: [
            { id: 'deep', k: 'item', link: of(4), sub: 'drop', kids: [{ id: 'deeper', k: 'item', link: of(6), sub: 'none' }] },
            { id: 'group', k: 'cats', root: of(6) },
        ] },
        { id: 'panel', k: 'item', link: of(6), sub: 'mega', kids: [
            { id: 'col', k: 'col', w: 12, kids: [{ id: 'list', k: 'links', kids: [{ id: 'l', k: 'link', link: { k: 'url', u: '/a' } }] }] },
        ] },
        { id: 'tabs', k: 'item', link: of(5), sub: 'tabs', src: of(5), kids: [
            { id: 'tabcol', k: 'col', w: 12, kids: [{ id: 'tabgroup', k: 'cats', root: { k: 'tab' } }] },
        ] },
    ]));

    /** Every part of the menu whose required fields are not whole. */
    const broken = (parts: readonly Part[]): readonly string[] => parts.flatMap((part) => [
        ...(partKind(descriptions, part.kind)?.fields ?? [])
            .filter((field) => !isComplete(descriptions, field, part.values[field.name]))
            .map((field) => `${part.id}.${field.name}`),
        ...broken(part.children),
    ]);

    it('has every part whole and standing where its kind may stand, whichever item and whichever submenu', () => {
        let made = 0;
        for (const partId of ['plain', 'nowhere', 'deep', 'deeper', 'panel', 'tabs']) {
            for (const shape of descriptions.submenus) {
                const held = locate(BAR.parts, partId)?.part;
                assert.ok(held);
                const change = switchSubmenu(BAR, descriptions, partId, submenuChoice(descriptions, CATALOGUE, BAR.parts, held, shape.code));
                if (!change.ok) {
                    assert.equal(change.refusal.code, 'submenu-may-not-open-here', `${partId} to ${shape.code}`);
                    continue;
                }
                made += 1;
                assert.deepEqual(broken(change.tree.parts), [], `${partId} to ${shape.code}`);
                assert.deepEqual(
                    change.tree.parts.map((part) => subtreeRefusal(descriptions, part, 'top', 0)).filter((refusal) => refusal !== null),
                    [],
                    `${partId} to ${shape.code}`
                );
            }
        }
        assert.ok(made > 12, `${String(made)} changes were made`);
    });
});
