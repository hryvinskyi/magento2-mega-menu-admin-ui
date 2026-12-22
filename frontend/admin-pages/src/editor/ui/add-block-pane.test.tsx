/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The pane a block is added to a column with: each kind of block the column accepts, with what it is for, and one
 * press that adds it and leaves the pane.
 *
 * What is listed is what the kinds say stands in a column, so a kind another module brings is offered here with no
 * line of this screen changing; what a kind is for is worded for the kinds the shop ships, and a kind with no words
 * is listed by its name alone.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage, testPage } from '../../test/editor-harness.tsx';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { Descriptions, FieldDescription, KindDescription } from '../domain/kind-descriptions.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import type { Tree } from '../domain/tree.ts';
import { AddBlockPane } from './AddBlockPane.tsx';
import { CatalogueStandingContext } from './catalogue-standing.ts';
import { applyEdit } from '../application/tree-edits.ts';
import { PicturePortsContext, type PicturePorts } from './picture-ports.ts';

afterEach(cleanup);

const { t } = testPage().translator;

const field = (name: string, type: FieldDescription['type'], required = false): FieldDescription => ({
    name, label: name, type, required, maxLength: null, minimum: null, maximum: null,
    choices: [], referenceKinds: [], fields: [], keyField: null,
});

const block = (code: string, label: string, fields: readonly FieldDescription[] = []): KindDescription => ({
    code, label, fields, places: ['column'], placeOfChildren: null, submenuField: null,
    startingValues: {}, startingChildren: [],
});

/** The shop's blocks: the three the fixtures hold, the three they leave out, and a kind no words are written for. */
const shop = (): Descriptions => {
    const plain = editorDescriptions();
    const labels: Readonly<Record<string, string>> = { cats: 'Category group', links: 'Links', products: 'Products' };
    const own = plain.parts.map((kind): KindDescription => ({ ...kind, label: labels[kind.code] ?? kind.label }));

    return {
        ...plain,
        parts: [
            ...own,
            block('filter', 'Filter links'),
            block('banner', 'Banner', [field('img', 'shownPicture', true)]),
            block('cms', 'CMS block'),
            block('video', 'Video'),
        ],
    };
};

const SIX = ['cats', 'links', 'filter', 'products', 'banner', 'cms'];

const panel = (link: StoredValue = { k: 'none' }): Tree => treeOf(storedTree([
    {
        id: 'it1', k: 'item', t: { '*': 'Bags' }, link, sub: 'mega', kids: [
            { id: 'colA', k: 'col', w: 6, kids: [] },
            { id: 'colB', k: 'col', w: 6, kids: [{ id: 'b1', k: 'links', kids: [] }] },
        ],
    },
]));

interface Drawn {
    readonly edits: TreeEdit[];
    readonly lefts: () => number;
}

function draw(
    tree: Tree,
    into: string,
    options: { readonly pictures?: PicturePorts; readonly descriptions?: Descriptions } = {}
): Drawn {
    const edits: TreeEdit[] = [];
    let left = 0;
    drawInPage(
        <PicturePortsContext.Provider value={options.pictures ?? { choosing: null, files: null }}>
            <AddBlockPane
                tree={tree}
                descriptions={options.descriptions ?? shop()}
                into={into}
                onAdd={(edit) => void edits.push(edit)}
                onBack={() => void (left += 1)}
            />
        </PicturePortsContext.Provider>
    );

    return { edits, lefts: () => left };
}

/** The row that adds the block called `label`. */
function rowFor(label: string): HTMLElement {
    const found = screen.getAllByRole('button').find((button) => button.querySelector('[data-row-label]')?.textContent === label);
    assert.ok(found !== undefined, `a row adds ${label}`);

    return found;
}

describe('the head of the pane', () => {
    it('says a block is added, under the way down to the column it is added to', () => {
        draw(panel(), 'colB');

        assert.ok(screen.getByRole('heading', { name: t('editor.addBlock.title') }));
        assert.ok(screen.getByText(`Bags › ${t('editor.form.columnNumber', 2)}`));
    });
});

describe('the blocks the pane offers', () => {
    it('are the kinds a column accepts, each with what it is for, and one that has no words by its name alone', () => {
        draw(panel(), 'colA', { pictures: { choosing: { choose: () => Promise.resolve(null) }, files: { of: () => Promise.resolve(null) } } });

        const rows = screen.getAllByRole('button').filter((one) => one.closest('[data-pane-head]') === null);
        assert.deepEqual(rows.map((one) => one.querySelector('[data-row-label]')?.textContent), [
            'Category group', 'Links', 'Filter links', 'Products', 'Banner', 'CMS block', 'Video',
        ]);
        for (const code of SIX) {
            assert.ok(screen.getByText(t(`editor.addBlock.about.${code}`)), `${code} says what it is for`);
        }
        assert.equal(within(rowFor('Video')).queryByText(/editor\.addBlock\.about/), null);
    });

    it('stand under one heading, in the order the shop’s blocks are told of, whatever order the kinds are listed in', () => {
        const listed = shop();
        draw(panel(), 'colA', { descriptions: { ...listed, parts: [...listed.parts].reverse() } });

        const group = screen.getByRole('group', { name: t('editor.addBlock.group') });
        assert.deepEqual(
            within(group).getAllByRole('button').map((one) => one.querySelector('[data-row-label]')?.textContent),
            ['Category group', 'Links', 'Filter links', 'Products', 'Banner', 'CMS block', 'Video']
        );
    });

    it('show a block that cannot start without a picture as one nobody can press where no picture can be chosen', () => {
        draw(panel(), 'colA');

        assert.ok(rowFor('Banner').hasAttribute('disabled'));
        assert.equal(rowFor('Links').hasAttribute('disabled'), false);
    });
});

describe('adding a block', () => {
    const category = { ...field('cat', 'reference', true), referenceKinds: ['cat', 'root', 'tab'] };
    const descriptions = editorDescriptions();
    const kinds = {
        ...descriptions,
        parts: [...descriptions.parts,
            block('filter', 'Filter', [category, field('attr', 'text', true), field('show', 'choice')]),
            block('cms', 'CMS', [field('ident', 'text', true)])],
    };

    it('uses the tab for every category-backed block and the first available CMS and attribute choices', () => {
        const tree = treeOf(storedTree([{ id: 'tabs', k: 'item', sub: 'tabs', src: { k: 'cat', id: 8 },
            kids: [{ id: 'col', k: 'col', w: 12, kids: [] }] }]));
        const added: StoredValue[] = [];
        const catalogue = { categories: [
            { id: 8, name: 'Bags', parentId: 2, level: 1, active: true, ownName: true, included: true, tabEligible: true, products: 0 },
            { id: 9, name: 'Cases', parentId: 8, level: 2, active: true, ownName: true, included: false, tabEligible: true, products: 3 },
        ], pages: [], blocks: [{ identifier: '007', title: 'Help' }],
            attributes: [{ code: 'size', label: 'Size' }] };
        drawInPage(<CatalogueStandingContext.Provider value={{ kind: 'listed', catalogue }}>
            <AddBlockPane tree={tree} descriptions={kinds} into="col" onBack={() => undefined} onAdd={(edit) => {
                const next = applyEdit(tree, kinds, edit);
                assert.ok(next.ok);
                const values = next.tree.parts[0]?.children[0]?.children[0]?.values;
                assert.ok(values);
                added.push(values);
            }} />
        </CatalogueStandingContext.Provider>);
        for (const label of ['cats', 'products', 'Filter', 'CMS']) {
            fireEvent.click(rowFor(label));
        }
        assert.deepEqual(added, [
            { root: { k: 'tab' }, t: { '*': 'Categories' }, hideEmpty: true },
            { cat: { k: 'tab' }, t: { '*': 'Best sellers' }, src: 'best', n: 2 },
            { cat: { k: 'tab' }, attr: 'size', show: 'links' }, { ident: '007' },
        ]);
    });

    it('does not save a filter with a root default while its catalogue is loading', () => {
        const defaults = { ...kinds, parts: kinds.parts.map(kind => kind.code === 'filter'
            ? { ...kind, startingValues: { cat: { k: 'root' }, attr: 'size' } } : kind) };
        const edits: TreeEdit[] = [];
        drawInPage(<CatalogueStandingContext.Provider value={{ kind: 'loading' }}>
            <AddBlockPane tree={panel()} descriptions={defaults} into="colA" onBack={() => undefined}
                onAdd={edit => void edits.push(edit)} />
        </CatalogueStandingContext.Provider>);
        fireEvent.click(rowFor('Filter'));
        assert.deepEqual(edits, []);
        assert.ok(rowFor('Filter').hasAttribute('disabled'));
    });

    it('prevents a filter insertion when only the catalogue root is available', () => {
        const catalogue = { categories: [], pages: [], attributes: [{ code: 'size', label: 'Size' }] };
        const edits: TreeEdit[] = [];
        drawInPage(<CatalogueStandingContext.Provider value={{ kind: 'listed', catalogue }}>
            <AddBlockPane tree={panel()} descriptions={kinds} into="colA" onBack={() => undefined}
                onAdd={edit => void edits.push(edit)} />
        </CatalogueStandingContext.Provider>);
        fireEvent.click(rowFor('Filter'));
        assert.deepEqual(edits, []);
        assert.ok(rowFor('Filter').hasAttribute('disabled'));
    });

    it('replaces an unavailable parent category with an active page for a new filter', () => {
        const catalogue = { categories: [{ id: 12, name: 'Cases', active: true, ownName: true, included: false,
            tabEligible: false, parentId: 2, level: 2, products: 5 }], pages: [], attributes: [{ code: 'size', label: 'Size' }] };
        const edits: TreeEdit[] = [];
        drawInPage(<CatalogueStandingContext.Provider value={{ kind: 'listed', catalogue }}>
            <AddBlockPane tree={panel({ k: 'cat', id: 99 })} descriptions={kinds} into="colA" onBack={() => undefined}
                onAdd={edit => void edits.push(edit)} />
        </CatalogueStandingContext.Provider>);
        fireEvent.click(rowFor('Filter'));
        assert.deepEqual(edits, [{ kind: 'add', insertion: {
            parentId: 'colA', index: 0, kind: 'filter', values: { attr: 'size', cat: { k: 'cat', id: 12 }, show: 'links' },
        } }]);
    });

    it('supplies a category for a filter even under a title with no link and leaves unavailable blocks disabled', () => {
        const catalogue = { categories: [{ id: 12, name: 'Cases', active: true, ownName: false, tabEligible: true, included: true, parentId: 2, level: 2, products: 5 }],
            pages: [], blocks: [], attributes: [{ code: 'color', label: 'Colour' }] };
        const edits: TreeEdit[] = [];
        drawInPage(<CatalogueStandingContext.Provider value={{ kind: 'listed', catalogue }}>
            <AddBlockPane tree={panel()} descriptions={kinds} into="colA" onBack={() => undefined}
                onAdd={(edit) => void edits.push(edit)} />
        </CatalogueStandingContext.Provider>);
        assert.ok(rowFor('CMS').hasAttribute('disabled'));
        fireEvent.click(rowFor('Filter'));
        assert.deepEqual(edits, [{ kind: 'add', insertion: {
            parentId: 'colA', index: 0, kind: 'filter', values: { attr: 'color', cat: { k: 'cat', id: 12 }, show: 'swatches' },
        } }]);
    });
    it('puts it last in the column and leaves the pane in one press', () => {
        const drawn = draw(panel(), 'colB');

        fireEvent.click(rowFor('Products'));

        assert.deepEqual(drawn.edits, [{ kind: 'add', insertion: { kind: 'products', parentId: 'colB', index: 1, values: {} } }]);
        assert.equal(drawn.lefts(), 1);
    });

    it('leads where the item above leads when its references accept that', () => {
        const drawn = draw(panel({ k: 'cat', id: 11 }), 'colA');

        fireEvent.click(rowFor('Category group'));

        assert.deepEqual(drawn.edits, [{ kind: 'add', insertion: { kind: 'cats', parentId: 'colA', index: 0, values: { root: { k: 'cat', id: 11 } } } }]);
    });

    it('waits for the picture a block starts with, then adds it holding that picture and leaves', async () => {
        const drawn = draw(panel(), 'colA', {
            pictures: {
                choosing: { choose: () => Promise.resolve('wysiwyg/b.png') },
                files: { of: () => Promise.resolve({ width: 800, height: 600, bytes: 1000 }) },
            },
        });

        fireEvent.click(rowFor('Banner'));
        assert.equal(drawn.lefts(), 0, 'nothing is added until the picture is chosen');

        await waitFor(() => assert.deepEqual(drawn.edits, [{
            kind: 'add',
            insertion: { kind: 'banner', parentId: 'colA', index: 0, values: { img: { file: 'wysiwyg/b.png', w: 280, h: 210 } } },
        }]));
        assert.equal(drawn.lefts(), 1);
    });
});
