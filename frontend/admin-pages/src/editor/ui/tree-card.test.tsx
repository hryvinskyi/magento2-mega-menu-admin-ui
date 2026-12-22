/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The tree as a card: what its head says of the bar, the way to add, what each row draws and reads beside the name,
 * and what its foot says. Choosing, dragging and the row menus are `tree-region.test.tsx`.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { createTestGlyphs } from '@hryvinskyi/admin-ui/testing';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage, testPage } from '../../test/editor-harness.tsx';
import type { Catalogue } from '../domain/catalogue-rows.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import { CatalogueStandingContext } from './catalogue-standing.ts';
import { TreeRegion } from './TreeRegion.tsx';
import type { PartMarking } from './tree-marks.ts';

afterEach(cleanup);

const { t, tn } = testPage().translator;

const glyphs = createTestGlyphs(['folder', 'sync', 'label', 'view_column', 'rule', 'palette', 'translate', 'warning']);

/** The shop's kinds, each drawn with the glyph the engine names for it. */
const descriptions = (): Descriptions => {
    const kinds = editorDescriptions();
    const own: Readonly<Record<string, string>> = { item: 'label', col: 'view_column', cats: 'sync', links: 'label' };

    return { ...kinds, parts: kinds.parts.map((kind) => ({ ...kind, icon: own[kind.code] ?? '' })) };
};

const typed = (id: string, title: string, extra: Record<string, StoredValue> = {}): StoredValue =>
    ({ id, k: 'item', t: { '*': title }, link: { k: 'none' }, sub: 'none', ...extra });

const followsCategory = (id: string): StoredValue => ({ id, k: 'item', link: { k: 'cat', id: 11 }, sub: 'none' });

const group = (id: string): StoredValue => ({ id, k: 'cats', root: { k: 'root' } });

function draw(
    kids: readonly StoredValue[],
    options: { readonly mayEdit?: boolean; readonly marks?: readonly PartMarking[]; readonly catalogue?: Catalogue } = {}
): void {
    const mayEdit = options.mayEdit !== false;
    drawInPage(
        <glyphs.Provider>
          <CatalogueStandingContext.Provider
            value={options.catalogue === undefined ? { kind: 'none' } : { kind: 'listed', catalogue: options.catalogue }}
          >
            <TreeRegion
                tree={treeOf(storedTree(kids))}
                descriptions={descriptions()}
                selected={null}
                onSelect={() => undefined}
                onAdd={mayEdit ? () => undefined : null}
                onEdit={mayEdit ? () => undefined : null}
                marks={options.marks ?? []}
            />
          </CatalogueStandingContext.Provider>
        </glyphs.Provider>
    );
}

const row = (name: string): HTMLElement => screen.getByRole('treeitem', { name: new RegExp(name) });

describe('the head of the tree card', () => {
    it('counts the bar and says how many of its parts take their name from the catalogue', () => {
        draw([typed('a', 'Bags'), followsCategory('b'), group('c')]);

        assert.ok(screen.getByText(tn('editor.tree.summary', 2, 3)));
    });

    it('says all of them follow the catalogue when each does', () => {
        draw([followsCategory('a'), group('b')]);

        assert.ok(screen.getByText(t('editor.tree.summaryAll', 2)));
    });

    it('says none follow when none does, rather than that all of them do', () => {
        draw([typed('a', 'Bags'), typed('b', 'Sale')]);

        assert.ok(screen.getByText(tn('editor.tree.summary', 0, 2)));
    });
});

describe('the foot of the tree card', () => {
    it('says how a row is moved, and which rows the catalogue fills in', () => {
        draw([typed('a', 'Bags'), group('b')]);

        assert.ok(screen.getByText(t('editor.tree.foot')));
    });

    it('says the menu is the theme\'s own, written by the module, while it is nothing but groups of subcategories', () => {
        draw([group('a')]);

        assert.ok(screen.getByText(t('editor.tree.footSeed')));
        assert.equal(screen.queryByText(t('editor.tree.foot')), null);
    });

    it('says neither to an admin who may only look, who moves nothing', () => {
        draw([group('a')], { mayEdit: false });

        assert.ok(screen.getByText(t('editor.tree.summaryAll', 1)));
        assert.equal(screen.queryByText(t('editor.tree.footSeed')), null);
        assert.equal(screen.queryByText(t('editor.tree.foot')), null);
    });
});

describe('a row of the tree', () => {
    it('reads what an item opens after its name', () => {
        draw([typed('a', 'Bags', { sub: 'mega', kids: [{ id: 'c', k: 'col', w: 4, kids: [] }] })]);

        assert.ok(within(row('Bags')).getByText(t('editor.tree.sub.mega')));
    });

    it('reads the width of a column after the names of what it holds', () => {
        draw([typed('a', 'Bags', {
            sub: 'mega',
            kids: [{ id: 'c', k: 'col', w: 4, kids: [
                { id: 'b', k: 'links', t: { '*': 'By style' }, kids: [] },
                { id: 'd', k: 'links', t: { '*': 'Care' }, kids: [] },
            ] }],
        })]);

        assert.ok(within(row('By style, Care')).getByText(t('editor.tree.column.width', 4)));
    });

    it('draws the glyph of what an item leads to, and the accent glyph of a group the catalogue fills in', () => {
        draw([typed('a', 'Bags', { link: { k: 'cat', id: 11 } }), group('b')]);

        const drawnBy = (name: string): string | null | undefined =>
            row(name).querySelector('.mega-menu-tree__glyph path')?.getAttribute('d');
        assert.equal(drawnBy('Bags'), glyphs.glyphPath('folder'));
        assert.equal(drawnBy(t('editor.tree.group.top')), glyphs.glyphPath('sync'));
        assert.equal(row(t('editor.tree.group.top')).querySelector('.mega-menu-tree__glyph')?.getAttribute('data-accent'), 'true');
        assert.equal(row('Bags').querySelector('.mega-menu-tree__glyph')?.getAttribute('data-accent'), null);
    });

    it('carries the marks the markings say, no more than eight, in the order they were handed in', () => {
        const icons = ['rule', 'palette', 'translate', 'warning', 'rule', 'palette', 'translate', 'warning', 'rule', 'palette'];
        const marking: PartMarking = () => icons.map((icon, at) => ({ icon, label: `mark ${String(at)}`, tone: 'accent' }));

        draw([typed('a', 'Bags')], { marks: [marking] });

        assert.deepEqual(
            within(row('Bags')).getAllByTitle(/^mark /).map((mark) => mark.getAttribute('title')),
            ['mark 0', 'mark 1', 'mark 2', 'mark 3', 'mark 4', 'mark 5', 'mark 6', 'mark 7']
        );
    });
});

const shop: Catalogue = {
    categories: [
        { id: 3, parentId: 2, level: 1, name: 'Bags', products: 16, active: true, ownName: false, tabEligible: true, included: true },
        { id: 4, parentId: 3, level: 2, name: 'Totes', products: 4, active: true, ownName: false, tabEligible: true, included: true },
        { id: 5, parentId: 3, level: 2, name: 'Satchels', products: 6, active: true, ownName: false, tabEligible: true, included: true },
        { id: 8, parentId: 2, level: 1, name: 'Sale', products: 22, active: true, ownName: false, tabEligible: true, included: true },
    ],
    pages: [],
};

const lineOf = (name: string): HTMLElement => {
    const found = [...document.querySelectorAll<HTMLElement>('.mega-menu-tree__row--auto')]
        .find((one) => one.querySelector('.mega-menu-tree__name')?.textContent === name);
    assert.ok(found !== undefined, `a line of the tree is called ${name}`);

    return found;
};

describe('a group of subcategories in the tree', () => {
    it('counts the categories it brings in the head, as a visitor finds each of them in the bar', () => {
        draw([typed('a', 'Bags'), group('g')], { catalogue: shop });

        assert.ok(screen.getByText(tn('editor.tree.summary', 1, 3)));
    });

    it('is followed by a grey line for each category, with what it holds, which nothing can be dropped on', () => {
        draw([group('g')], { catalogue: shop });

        assert.ok(within(lineOf('Bags')).getByText(tn('editor.form.reference.products', 16)));
        assert.ok(within(lineOf('Sale')).getByText(tn('editor.form.reference.products', 22)));
        assert.equal(lineOf('Bags').getAttribute('draggable'), null);
    });

    it('says how many categories stand below each when it lists two levels', () => {
        draw([{ id: 'g', k: 'cats', root: { k: 'root' }, depth: 2 }], { catalogue: shop });

        assert.ok(within(lineOf('Bags')).getByText(
            `${tn('editor.form.reference.products', 16)} · ${t('editor.tree.group.below', 2)}`
        ));
        assert.ok(within(lineOf('Sale')).getByText(tn('editor.form.reference.products', 22)));
    });

    it('says so when it brings none, and why when it takes only the rest of the categories', () => {
        draw([{ id: 'g', k: 'cats', root: { k: 'cat', id: 4 } }], { catalogue: shop });
        assert.ok(lineOf(t('editor.tree.group.empty')));
        cleanup();

        draw(
            [{ id: 'g', k: 'cats', root: { k: 'root' }, rest: true }, { id: 'h', k: 'item', link: { k: 'cat', id: 3 }, sub: 'none' }],
            { catalogue: { ...shop, categories: shop.categories.slice(0, 1) } }
        );
        assert.ok(lineOf(t('editor.tree.group.emptyRest')));
    });

    it('is closed and opened again by its arrow, which takes its lines away and brings them back', () => {
        draw([group('g')], { catalogue: shop });

        fireEvent.click(screen.getByRole('button', { name: t('editor.tree.collapse', t('editor.tree.group.top')) }));
        assert.equal(document.querySelector('.mega-menu-tree__row--auto'), null);

        fireEvent.click(screen.getByRole('button', { name: t('editor.tree.expand', t('editor.tree.group.top')) }));
        assert.ok(lineOf('Bags'));
    });

    it('has no lines and no arrow while the catalogue is not known', () => {
        draw([group('g')]);

        assert.equal(document.querySelector('.mega-menu-tree__row--auto'), null);
        assert.equal(screen.queryByRole('button', { name: /editor\.tree\.(collapse|expand)/ }), null);
    });
});
