/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import {
    describedField, describedItem, describedKind, describedLinks, describedReferences,
    editorData, editorWording, offeredValue,
} from '../../test/editor-document-fixtures.ts';
import { open, submenuShown } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { connectFrame } from '../../test/frame-channel.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, expandRow, type DrawnEditor } from '../../test/editor-harness.tsx';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import { condition, group as rule } from '../../test/rule-fixtures.ts';
import type { BlockReading, GroupViewing } from '../application/ports.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import { locate } from '../domain/tree.ts';

afterEach(cleanup);

const field = (name: string, type: string, extra = {}) => describedField({ name, label: name, type, ...extra });
const cat = (id: number) => ({ k: 'cat', id });
const reference = (name: string) => field(name, 'reference', { accepts: ['cat', 'root', 'tab'], required: true });
const block = (code: string, fields: unknown[], choices: unknown[] = []) =>
    describedKind({ code, label: code, places: ['column'], fields, choices });
const show = [field('show', 'choice'), field('count', 'flag')];
const display = (extra: string) => [offeredValue('show', 'links', 'Links'), offeredValue('show', extra, extra)];
const title = field('t', 'titles');
const kinds = [
    describedItem(), describedLinks(),
    describedKind({ code: 'col', places: ['panel'], placeOfChildren: 'column' }),
    describedKind({ code: 'link', places: ['block'], fields: [
        field('link', 'reference', { accepts: ['cat', 'cms', 'url'], help: 'Names follow pages.' }),
    ] }),
    block('products', [title, field('src', 'choice'), reference('cat'), field('n', 'number', { minimum: 1, maximum: 4 })],
        ['new', 'sale', 'best'].map((v) => offeredValue('src', v, v))),
    block('banner', [field('img', 'shownPicture'), field('alt', 'titles', { help: 'Description for readers.' }),
        field('kicker', 'titles'), title, field('cta', 'titles'), field('link', 'reference', { accepts: ['cat', 'cms', 'url', 'none'] }),
        field('tone', 'choice'), field('hide', 'screens', { group: 'Display' })]),
    block('cms', [field('ident', 'text', { help: 'Manage content here.' }), title]),
    block('filter', [title, field('attr', 'text', { help: 'Layered navigation only.' }), reference('cat'), ...show], display('swatches')),
    describedKind({
        code: 'cats', places: ['top', 'dropdown', 'column'],
        fields: [title, reference('root'), field('rest', 'flag'), field('depth', 'number', { minimum: 1, maximum: 2 }),
            field('sort', 'choice'), field('hideEmpty', 'flag'), field('viewAll', 'flag'), ...show,
            field('hide', 'screens', { group: 'Display' }), field('max', 'number'), field('ov', 'records', { keyField: 'cat' }), field('badge', 'text', { in: 'ov', maxLength: 40 })],
        choices: [...display('tiles'), ...['pos', 'name', 'count'].map((v) => offeredValue('sort', v, v))],
    }),
];
const category = (id: number, name: string, products: number, parentId = 8) =>
    ({ id, parentId, level: 2, products, name, url: '/' + name, active: true, ownName: false, tabEligible: true, included: true });
const catalogue = {
    categories: [category(8, 'Bags', 9, 2), category(9, 'Totes', 2), category(10, 'Cases', 7), category(11, 'Mini', 1, 9)],
    pages: [{ identifier: 'delivery', title: 'Delivery', active: true }],
    blocks: [{ identifier: '007', title: 'Help' }],
    attributes: [{ code: 'size', label: 'Size' }, { code: 'color', label: 'Colour' }],
    categoryLink: 'Alle %1',
};
const phrase = (name: string, ...args: (string | number)[]) =>
    args.reduce<string>((line, arg, i) => line.replace('%' + (i + 1), String(arg)), editorWording('editor.block.' + name));
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const select = (name: string, value: string) => fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });
/** The settings that stand closed at the end of the inspector. */
const more = () => screen.getByRole('group', { name: phrase('more') });
const type = (name: string, value: string) => fireEvent.input(screen.getByRole('textbox', { name }), { target: { value } });

async function inspect(data: StoredObject, options: {
    locked?: boolean; tabs?: boolean; bar?: boolean; group?: GroupViewing; blocks?: BlockReading;
    categories?: typeof catalogue.categories;
    nextCategories?: typeof catalogue.categories;
    beside?: StoredObject[];
} = {}) {
    const listed = { ...catalogue, categories: options.categories ?? catalogue.categories };
    const editor = drawEditor(editorData({
        previews: options.tabs ? [{ storeId: 1, address: 'https://shop.test/first' },
            { storeId: 2, address: 'https://shop.test/second' }] : [],
        partKinds: kinds, may: { change: !options.locked, publish: false },
        referenceKinds: [...describedReferences(), { code: 'root', label: 'Root', fields: [], choices: [] }],
    }), {
        catalogue: { of: async (id) => id === 1 ? listed : {
            ...listed, categories: options.nextCategories ?? listed.categories, blocks: [{ identifier: 'hilfe', title: 'Hilfe' }],
        } },
        ...(options.group ? { viewingGroups: options.group } : {}),
        ...(options.blocks ? { blocks: options.blocks } : {}),
    });
    const part = { id: 'target', ...data };
    const tree = treeOf(storedTree(options.bar ? [part, ...options.beside ?? []] : [{
        id: 'top', k: 'item', link: cat(8), sub: options.tabs ? 'tabs' : 'mega', src: cat(8),
        kids: [{ id: 'column', k: 'col', w: 12, kids: [part] }],
    }]));
    await editor.read(tree);
    if (!options.bar) {
        expandRow('column');
    }
    const row = screen.getAllByRole('treeitem').find((item) => item.dataset['partId'] === 'target');
    assert.ok(row);
    fireEvent.click(row);

    return editor;
}

it('follows frame tab changes without echo, switches the same top manually and resets on another store', async () => {
    const requests: (number | null)[] = [];
    const editor = await inspect({ k: 'products', cat: { k: 'tab' }, src: 'best', n: 1 }, { tabs: true, blocks: {
        products: async ({ categoryId }) => { requests.push(categoryId); return ['Products of ' + categoryId]; },
        values: async () => [],
    } });
    await screen.findByText('Products of 9');
    const { report, sent } = await connectFrame(editor.container);
    sent.length = 0;
    await report(submenuShown('top', 10));
    await report(submenuShown('top', 10));
    await waitFor(() => assert.deepEqual(requests, [9, 10]));
    assert.deepEqual(sent, []);
    select(phrase('previewTab'), '9');
    await report(submenuShown('top', 9));
    assert.deepEqual(sent, [open('top', 9)]);
    assert.deepEqual(requests, [9, 10, 9]);
    await report(submenuShown('top', 10));
    select(editorWording('editor.version.storeView'), '2');
    await waitFor(() => assert.equal(requests.at(-1), 9));
    assert.equal(editor.saves.length, 0);
});

for (const part of [{ k: 'filter', attr: 'size', cat: { k: 'tab' } }, { k: 'cats', root: { k: 'tab' } }]) {
    it('uses the rendered category in the ' + part.k + ' inspector and falls back when missing', async () => {
        const editor = await inspect(part, { tabs: true });
        const { report } = await connectFrame(editor.container);
        const selected = () => document.querySelector<HTMLSelectElement>('select[id$="-tab"]')?.value;
        assert.equal(selected(), '9');
        await report(submenuShown('top', 10));
        assert.equal(selected(), '10');
        await report(submenuShown('top', 99));
        assert.equal(selected(), '9');
    });
}

function saved(editor: DrawnEditor) {
    act(() => editor.time.advance(SAVE_AFTER_MS));
    const tree = editor.saves.at(-1)?.tree;
    assert.ok(tree, 'the draft changed');
    const part = locate(tree.parts, 'target')?.part;
    assert.ok(part);

    return { tree, part };
}

it('writes the product source, category and numeric count and reads the matching draft choices in each view', async () => {
    const requests: unknown[] = [];
    const editor = await inspect({ k: 'products', cat: cat(8), src: 'best', n: 2 }, { blocks: {
        products: async (query) => {
            requests.push(query);
            return ['Market tote', 'Case'];
        },
        values: async () => [],
    } });
    assert.ok(await screen.findByText('Market tote, Case'));
    assert.ok(screen.getByText(phrase('worked')));
    fireEvent.click(screen.getByRole('radio', { name: /sale/ }));
    select(phrase('from'), '9');
    click('4');
    select(editorWording('editor.version.storeView'), '2');
    await waitFor(() => assert.deepEqual(requests.at(-1), { storeId: 2, source: 'sale', categoryId: 9, count: 4 }));
    assert.ok(await screen.findByText(phrase('fewer', 4, 2)));
    assert.deepEqual(saved(editor).part.values, { src: 'sale', cat: cat(9), n: 4 });
});

it('cancels the older read, keeps the empty list and sends a null category for the whole catalogue', async () => {
    const signals: AbortSignal[] = [];
    let finish = (_names: readonly string[]): void => undefined;
    await inspect({ k: 'products', cat: { k: 'root' }, src: 'new', n: 1 }, { blocks: {
        products: (query, signal) => {
            assert.ok(query.categoryId === null);
            signals.push(signal);
            return signals.length === 1 ? new Promise((resolve) => { finish = resolve; }) : Promise.resolve([]);
        },
        values: async () => [],
    } });
    await waitFor(() => assert.equal(signals.length, 1));
    click('2');
    await screen.findByText(phrase('none'));
    await act(async () => finish(['Old']));
    assert.ok(signals[0]?.aborted);
    assert.ok(screen.queryByText('Old') === null && screen.getByText(phrase('none')));
});

const stock = [
    category(8, 'Bags', 9, 2),
    { ...category(7, 'Sold out', 4), tabEligible: false },
    { ...category(9, 'Totes', 0), included: false },
    category(10, 'Cases', 7),
    category(11, 'Mini', 1, 9),
];

it('waits for the selected store catalogue before asking for the products of its first tab', async () => {
    const requests: string[] = [];
    await inspect({ k: 'products', cat: { k: 'tab' }, src: 'best', n: 1 }, {
        tabs: true, nextCategories: [category(8, 'Taschen', 2, 2), category(12, 'Koffer', 2)], blocks: {
            products: async ({ storeId, categoryId }) => {
                requests.push(storeId + '/' + categoryId);
                return ['Products of ' + categoryId];
            },
            values: async () => [],
        },
    });
    await screen.findByText('Products of 9');
    select(editorWording('editor.version.storeView'), '2');
    await screen.findByText('Products of 12');
    assert.deepEqual(requests, ['1/9', '2/12']);
});

it('shows an empty product list without requesting a category when there are no rendered tabs', async () => {
    const requests: unknown[] = [];
    await inspect({ k: 'products', cat: { k: 'tab' }, src: 'best', n: 1 }, {
        tabs: true, categories: stock.slice(0, 2), blocks: {
            products: async query => { requests.push(query); return ['Unreachable']; }, values: async () => [],
        },
    });
    assert.deepEqual(requests, []);
    assert.ok(screen.getByText(phrase('none')));
});

it('shows subcategories of the first rendered tab even if it is excluded from automatic groups', async () => {
    await inspect({ k: 'cats', root: { k: 'tab' } }, { tabs: true, categories: stock });
    const picker = screen.getByRole('combobox', { name: phrase('previewTab') });
    assert.deepEqual(within(picker).getAllByRole('option').map(option => option.textContent), ['Totes', 'Cases']);
    assert.ok(screen.getByText('Mini'));
});

it('reads products from the open tab until an explicit category is chosen', async () => {
    const editor = await inspect({ k: 'products', cat: { k: 'tab' }, src: 'best', n: 1 }, { tabs: true, categories: stock, blocks: {
        products: async ({ categoryId }) => ['Products of ' + categoryId],
        values: async () => [],
    } });
    assert.equal(screen.getByRole('option', { selected: true, name: /Totes|Sold out/ }).textContent, 'Totes');
    await screen.findByText('Products of 9');
    const followed = within(screen.getByRole('group', { name: phrase('from') }));
    assert.ok(followed.getByText(phrase('tab')) && followed.queryByRole('button') === null);
    select(phrase('previewTab'), '10');
    await screen.findByText('Products of 10');
    assert.equal(editor.saves.length, 0);
    fireEvent.change(within(more()).getByRole('combobox', { name: phrase('from') }), { target: { value: '8' } });
    await screen.findByText('Products of 8');
    const { tree, part } = saved(editor);
    assert.equal(tree.revision, 1);
    assert.deepEqual(part.values['cat'], cat(8));
});

it('shows filter counts for the open tab and writes the attribute with its display choice', async () => {
    const editor = await inspect({ k: 'filter', attr: 'size', cat: { k: 'tab' } }, { tabs: true, blocks: {
        products: async () => [],
        values: async ({ categoryId, attribute }) => [{ label: attribute, count: categoryId }],
    } });
    assert.ok(await screen.findByText('size 9'));
    assert.ok(screen.getByText('Layered navigation only.'));
    select(phrase('previewTab'), '10');
    select(phrase('attribute'), 'color');
    await screen.findByText('color 10');
    assert.ok(screen.getByText(phrase('valueHelp', 'Cases', '/Cases?color=…')));
    assert.deepEqual(saved(editor).part.values, { cat: { k: 'tab' }, attr: 'color', show: 'swatches' });
});

it('never asks for filter links without a category page and keeps an absent attribute selected', async () => {
    const requests: unknown[] = [];
    const editor = await inspect({ k: 'filter', cat: { k: 'root' }, attr: 'retired' }, { blocks: {
        products: async () => [], values: async (query) => { requests.push(query); return []; },
    } });
    assert.ok(screen.getByRole('option', { name: 'retired', selected: true }));
    assert.ok(screen.getByText(editorWording('editor.form.none')));
    assert.deepEqual(requests, []);
    const picker = screen.getByRole('combobox', { name: phrase('inCategory') });
    assert.ok(within(picker).queryByRole('option', { name: phrase('top') }) === null);
    select(phrase('inCategory'), '9');
    assert.deepEqual(saved(editor).part.values, { cat: cat(9), attr: 'retired' });
});

it('keeps the root unavailable while a filter waits for its category choices', async () => {
    await inspect({ k: 'filter', cat: cat(8), attr: 'size' });
    select(editorWording('editor.version.storeView'), '2');
    assert.ok(screen.queryByRole('option', { name: 'Root' }) === null);
    assert.ok(await screen.findByRole('combobox', { name: phrase('inCategory') }));
});

it('offers only real active category pages for a filter outside tabs', async () => {
    await inspect({ k: 'filter', cat: cat(8), attr: 'size' }, {
        categories: [category(8, 'Bags', 9, 2), { ...category(9, 'Hidden', 4), active: false }],
    });
    const picker = screen.getByRole('combobox', { name: phrase('inCategory') });
    assert.deepEqual(within(picker).getAllByRole('option').map(option => option.textContent), ['Bags']);
});

it('keeps the unavailable CMS block until replaced and refreshes the choices with the view', async () => {
    const editor = await inspect({ k: 'cms', ident: 'retired' });
    assert.ok(screen.getByRole('option', { name: 'retired', selected: true }));
    assert.ok(screen.getByText('Manage content here.'));
    assert.ok(screen.getByRole('option', { name: 'Help (007)' }));
    select(phrase('block'), '007');
    select(editorWording('editor.version.storeView'), '2');
    assert.ok(await screen.findByRole('option', { name: 'Hilfe (hilfe)' }));
    assert.ok(screen.getByRole('option', { name: '007', selected: true }));
    assert.equal(saved(editor).part.values['ident'], '007');
});

it('replaces the alternative text error with field help and changes both picture dimensions without losing the file', async () => {
    const editor = await inspect({ k: 'banner', img: { file: 'bag.jpg', w: 280, h: 350 } });
    assert.ok(screen.getByText(phrase('missing')));
    assert.ok(screen.queryByText('Description for readers.') === null);
    type(phrase('alt'), 'Zip pocket');
    assert.ok(screen.getByText('Description for readers.'));
    assert.ok(screen.queryByText(phrase('missing')) === null);
    assert.equal(more().hasAttribute('open'), false, 'what the design of a banner does not show stands closed');
    const design = screen.getByRole('heading', { name: editorWording('editor.partDesign.row.group') });
    assert.ok(design.compareDocumentPosition(more()) & Node.DOCUMENT_POSITION_FOLLOWING, 'and at the end');
    for (const name of [editorWording('editor.form.width'), phrase('height')]) {
        assert.ok(within(more()).getByRole('textbox', { name }));
    }
    type(editorWording('editor.form.width'), '320');
    type(phrase('height'), '400');
    type(phrase('small'), 'Carry');
    type(phrase('button'), 'Explore');
    assert.ok(within(more()).getByRole('combobox', { name: 'tone' }));
    assert.deepEqual(saved(editor).part.values, {
        img: { file: 'bag.jpg', w: 320, h: 400 }, alt: { '*': 'Zip pocket' }, kicker: { '*': 'Carry' }, cta: { '*': 'Explore' },
    });
});

it('says an empty small heading and an empty button are none, and asks for no word in place of the heading', async () => {
    await inspect({ k: 'banner', img: { file: 'bag.jpg', w: 280, h: 350 } });
    const said = [phrase('small'), phrase('button'), 't'].map((name) => screen.getByRole('textbox', { name }).getAttribute('placeholder'));
    assert.deepEqual(said, [editorWording('editor.form.none'), editorWording('editor.form.none'), null]);
});

it('leaves the heading of a group nobody typed one for empty and says there is none, not what its category is called', async () => {
    await inspect({ k: 'cats', root: cat(8) });
    const heading = screen.getByRole('textbox', { name: 't' });
    assert.ok(heading instanceof HTMLInputElement);
    assert.deepEqual([heading.value, heading.placeholder], ['', editorWording('editor.form.none')]);
    assert.ok(screen.queryByText(editorWording('editor.form.titles.emptyNamed')) === null);
});

it('chooses a title key per banner field when only the alternative text has a store override', async () => {
    const editor = await inspect({ k: 'banner', alt: { '*': 'Shared', en: 'English' }, cta: { '*': 'Shop' } });
    type(phrase('alt'), 'Red tote');
    type(phrase('button'), 'Browse');
    assert.deepEqual(saved(editor).part.values, { alt: { '*': 'Shared', en: 'Red tote' }, cta: { '*': 'Browse' } });
});

it('selects a page from the same banner destination list as the current category', async () => {
    const editor = await inspect({ k: 'banner', link: cat(9) });
    const picker = screen.getByRole('combobox', { name: 'link' });
    assert.ok(within(picker).getByRole('option', { name: 'Totes', selected: true }));
    select('link', 'cms:delivery');
    assert.deepEqual(saved(editor).part.values['link'], { k: 'cms', id: 'delivery' });
});

const group = { k: 'cats', root: cat(8), t: { '*': 'Styles' } };

it('commits name and visibility in the same list, keeps badges and translations and cancels an abandoned rename', async () => {
    const editor = await inspect({ ...group, ov: [{ cat: cat(9), t: { de: 'Koffer' }, badge: 'New' }] });
    const rename = phrase('rename', 'Totes');
    const box = phrase('edit', 'Totes');
    click(phrase('rename', 'Cases'));
    assert.ok(screen.queryByRole('textbox', { name: phrase('badge', 'Cases') }) === null, 'renaming opens one field');
    click(phrase('addBadge'));
    type(phrase('badge', 'Cases'), 'Sale');
    click(phrase('keep'));
    click(rename);
    assert.ok(screen.getByRole('textbox', { name: phrase('badge', 'Totes') }), 'a badge it has can be changed');
    type(box, 'Ignore');
    fireEvent.keyDown(screen.getByRole('textbox', { name: box }), { key: 'Escape' });
    click(rename);
    type(box, '  Small  ');
    fireEvent.keyDown(screen.getByRole('textbox', { name: box }), { key: 'Enter' });
    click(phrase('omit', 'Totes'));
    assert.ok(screen.getByText('Small'));
    assert.ok(screen.getByRole('button', { name: phrase('show', 'Totes') }));
    assert.deepEqual(saved(editor).part.values['ov'], [
        { cat: cat(9), t: { de: 'Koffer', '*': 'Small' }, badge: 'New', hide: true }, { cat: cat(10), badge: 'Sale' },
    ]);
});

it('moves the focus into the name when a rename begins, and back to its control when a key ends it', async () => {
    await inspect(group);
    for (const key of ['Enter', 'Escape']) {
        click(phrase('rename', 'Totes'));
        const field = screen.getByRole('textbox', { name: phrase('edit', 'Totes') });
        assert.equal(document.activeElement, field);

        fireEvent.keyDown(field, { key });

        assert.equal(document.activeElement, screen.getByRole('button', { name: phrase('rename', 'Totes') }), key);
    }
});

it('renames an existing store override without replacing the shared category name', async () => {
    const editor = await inspect({ ...group, ov: [{ cat: cat(9), t: { '*': 'Shared', en: 'Local' } }] });
    click(phrase('rename', 'Totes'));
    type(phrase('edit', 'Totes'), 'Canvas');
    click(phrase('keep'));
    assert.deepEqual(saved(editor).part.values['ov'], [{ cat: cat(9), t: { '*': 'Shared', en: 'Canvas' } }]);
});

it('keeps a name that was typed when the person goes on to something else without a word of it', async () => {
    const editor = await inspect(group);
    click(phrase('rename', 'Totes'));
    type(phrase('edit', 'Totes'), 'Canvas');
    fireEvent.focusOut(screen.getByRole('textbox', { name: phrase('edit', 'Totes') }), { relatedTarget: document.body });
    assert.ok(screen.queryByRole('textbox', { name: phrase('edit', 'Totes') }) === null);
    assert.deepEqual(saved(editor).part.values['ov'], [{ cat: cat(9), t: { '*': 'Canvas' } }]);
});

it('keeps the row open, with the name typed so far, when adding a badge takes the focused button away', async () => {
    const editor = await inspect(group);
    click(phrase('rename', 'Totes'));
    type(phrase('edit', 'Totes'), 'Canvas');
    fireEvent.focusOut(screen.getByRole('button', { name: phrase('addBadge') }), { relatedTarget: null });
    click(phrase('addBadge'));
    assert.equal(document.activeElement, screen.getByRole('textbox', { name: phrase('badge', 'Totes') }));
    type(phrase('badge', 'Totes'), 'Sale');
    assert.deepEqual(saved(editor).part.values['ov'], [{ cat: cat(9), t: { '*': 'Canvas' }, badge: 'Sale' }]);
});

it('leaves a category that has its own name as it is when what is typed is empty', async () => {
    const editor = await inspect(group);
    click(phrase('rename', 'Totes'));
    type(phrase('edit', 'Totes'), ' ');
    click(phrase('keep'));
    act(() => editor.time.advance(SAVE_AFTER_MS));
    assert.ok(screen.getByText('Totes', { selector: 'span' }));
    assert.deepEqual(editor.saves, []);
});

it('explains automatic exclusions before conversion even without a saved group', async () => {
    const editor = await inspect({ ...group, hideEmpty: true }, { categories: stock });
    assert.ok(screen.queryByText(editorWording('editor.group.leftOut.notInMenus')));
    assert.ok(screen.queryByText(editorWording('editor.group.leftOut.nothingToBuy')));
    click(editorWording('editor.group.convert.open'));
    assert.deepEqual(saved(editor).part.children.map(entry => entry.values['link']), [cat(10)]);
});

it('keeps categories excluded from menus out of conversion while the draft order changes', async () => {
    const editor = await inspect(group, { group: { read: async () => [
        { categoryId: 9, title: 'Totes', ownTitle: '', badge: '', leftOut: 'notInMenus' },
        { categoryId: 10, title: 'Cases', ownTitle: '', badge: '', leftOut: '' },
    ] } });
    await screen.findByText(editorWording('editor.group.leftOut.notInMenus'));
    click(phrase('most'));
    click(editorWording('editor.group.convert.open'));
    assert.deepEqual(saved(editor).part.children.map((entry) => entry.values['link']), [cat(10)]);
});

it('combines the count and tile settings and keeps the remaining group fields editable', async () => {
    const editor = await inspect(group);
    click(phrase('most'));
    click(phrase('tiles'));
    click(phrase('counts'));
    click(phrase('two'));
    type('max', '1');
    fireEvent.click(screen.getByRole('switch', { name: 'rest' }));
    fireEvent.click(screen.getByRole('switch', { name: phrase('viewAll') }));
    assert.ok(screen.getByText(phrase('all', 'Alle Bags')), 'the storefront’s own words of the link');
    fireEvent.click(screen.getByRole('switch', { name: phrase('hideEmpty') }));
    assert.deepEqual(saved(editor).part.values, {
        ...{ root: cat(8), t: group.t }, sort: 'count', count: true, show: 'links', depth: 2, max: 1,
        rest: true, viewAll: true, hideEmpty: true,
    });
});

it('converts only the current entries in order in one edit and undo restores the exact group', async () => {
    const values = { root: cat(8), t: group.t, hide: { shop: { phone: true } }, ov: [{ cat: cat(9), badge: 'New' }] };
    const editor = await inspect({ k: 'cats', ...values });
    click(phrase('most'));
    click(editorWording('editor.group.convert.open'));
    assert.ok(screen.getByText(editorWording('editor.undo.links.other').replace('%1', '2')), 'the strip says what the group became');
    const { tree, part } = saved(editor);
    assert.equal(tree.revision, 2);
    assert.equal(part.kind, 'links');
    assert.deepEqual(part.values, { t: values.t, hide: values.hide });
    assert.deepEqual(part.children.map((entry) => entry.values), [{ link: cat(10) }, { link: cat(9), badge: 'New' }]);
    await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
    click(phrase('undo'));
    const restored = saved(editor).part;
    assert.equal(restored.kind, 'cats');
    assert.ok(screen.queryByRole('button', { name: phrase('undo') }) === null, 'there is nothing left to put back');
    assert.deepEqual(restored.values, { ...values, sort: 'count' });
});

it('keeps restrictions on converted items and restores the original two-level bar group on undo', async () => {
    const common = { cond: rule('all', condition('customer_group', '==', '2')), hide: { standard: { phone: true } }, ds: { fs: 18 } };
    const titles = { '*': 'Handbags', de: 'Taschen' };
    const values = { ...common, root: cat(8), depth: 2, ov: [{ cat: cat(10), hide: true }, { cat: cat(9), badge: 'New', t: titles }] };
    const editor = await inspect({ k: 'cats', ...values }, { bar: true });
    click(phrase('turn'));
    const { tree, part } = saved(editor);
    assert.deepEqual(tree.parts.map((one) => one.kind), ['item', 'cats']);
    assert.equal(part.values['rest'], true);
    assert.deepEqual(tree.parts[0]?.values, { ...common, link: cat(9), sub: 'drop', badge: 'New', t: titles });
    assert.deepEqual(tree.parts[0]?.children[0]?.values['root'], cat(9));
    await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
    click(phrase('undo'));
    const restored = saved(editor);
    assert.equal(restored.tree.parts.length, 1);
    assert.deepEqual(restored.part.values, values);
});

const links = { k: 'links', kids: [{ id: 'a', k: 'link', link: cat(9) }, { id: 'b', k: 'link', link: cat(10) }] };

it('adds a page as a link, moves it up and removes another link without changing the others', async () => {
    const editor = await inspect(links);
    assert.ok(screen.getByText('Names follow pages.'));
    select(phrase('addLink'), 'cms:delivery');
    fireEvent.click(screen.getAllByRole('button', { name: editorWording('editor.tree.menu.moveUp') })[2] ?? document.body);
    click(phrase('remove', 'Totes'));
    assert.deepEqual(saved(editor).part.children.map((one) => one.values['link']), [{ k: 'cms', id: 'delivery' }, cat(10)]);
});

it('keeps the source visible when a read fails and offers no draft changes in viewing mode', async () => {
    await inspect({ k: 'products', cat: cat(8), src: 'best', n: 1 }, { locked: true, blocks: {
        products: async () => { throw new Error('private reason'); }, values: async () => [],
    } });
    await screen.findByText(phrase('failed'));
    const inspector = within(screen.getByText(phrase('failed')).closest('section') ?? document.body);
    assert.deepEqual(['textbox', 'combobox', 'switch', 'radio'].filter((role) => inspector.queryAllByRole(role).length > 0), []);
    assert.deepEqual([phrase('which'), phrase('from'), 'n'].map((name) => inspector.getByRole('group', { name }).textContent), ['best', 'Bags', '1']);
});

it('lists in the group at the end of the bar only what has no item of its own, and nothing about where it shows', async () => {
    await inspect({ k: 'cats', root: { k: 'root' }, rest: true, hide: {} }, {
        bar: true, beside: [{ id: 'bags', k: 'item', link: cat(8), sub: 'none' }],
        categories: [category(8, 'Bags', 9, 2), category(12, 'Shoes', 3, 2)].map((one) => ({ ...one, level: 2 })),
    });
    const list = within(screen.getByRole('list', { name: phrase('now') }));
    assert.deepEqual(list.getAllByRole('listitem').map((row) => row.querySelector('.mega-menu-list__title')?.textContent), ['Shoes']);
    assert.ok(screen.queryByRole('heading', { name: 'Display' }) === null);
});

it('says where the only group of a new menu shows', async () => {
    await inspect({ k: 'cats', root: { k: 'root' }, rest: true, hide: {} }, { bar: true });
    assert.ok(screen.getByRole('heading', { name: 'Display' }));
});

it('gives the reason of a category the shop leaves out, and none for one that was left out here', async () => {
    await inspect({ ...group, ov: [{ cat: cat(9), hide: true }] }, { group: { read: async () => [
        { categoryId: 10, title: 'Cases', ownTitle: '', badge: '', leftOut: 'notInMenus' },
    ] } });
    assert.ok(await screen.findByText(editorWording('editor.group.leftOut.notInMenus')));
    assert.ok(screen.queryByText(editorWording('editor.group.leftOut.leftOutByHand')) === null);
    assert.ok(screen.getByText(editorWording('editor.group.leftOutSummary').replace('%1', '1')), 'the shop leaves one of them out');
});

it('clears category overrides when the group changes parent without replacing other settings, and offers them back', async () => {
    const editor = await inspect({ ...group, ov: [{ cat: cat(9), hide: true }], sort: 'name' });
    select(phrase('subcategories'), '9');
    assert.ok(screen.getByText('Mini'));
    assert.deepEqual(saved(editor).part.values, { t: group.t, root: cat(9), ov: [], sort: 'name' });
    assert.ok(screen.getByText(editorWording('editor.undo.settings.one').replace('%1', '1')));
    await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
    click(phrase('undo'));
    assert.deepEqual(saved(editor).part.values, { t: group.t, root: cat(8), ov: [{ cat: cat(9), hide: true }], sort: 'name' });
});

it('turns the group in a dropdown into items at the same position with no following group', async () => {
    const editor = drawEditor(editorData({ partKinds: kinds }), { catalogue: { of: async () => catalogue } });
    await editor.read(treeOf(storedTree([{ id: 'target', k: 'item', sub: 'drop', link: cat(8), kids: [
        { id: 'first', k: 'item', link: cat(8) }, { id: 'group', ...group }, { id: 'last', k: 'item', link: cat(11) },
    ] }])));
    fireEvent.click(screen.getAllByRole('treeitem')[2] ?? document.body);
    click(phrase('turn'));
    const { tree, part } = saved(editor);
    assert.equal(tree.revision, 1);
    assert.deepEqual(part.children.map((child) => child.values['link']), [cat(8), cat(9), cat(10), cat(11)]);
});

it('allows viewing links but offers no edits to an admin who may only look', async () => {
    await inspect(links, { locked: true });
    const list = within(screen.getByRole('list', { name: 'Links' }));
    assert.ok(list.getByText('Totes'));
    assert.ok(list.queryByRole('button', { name: phrase('remove', 'Totes') }) === null);
    assert.ok(screen.queryByRole('combobox', { name: phrase('addLink') }) === null);
});
