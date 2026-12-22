/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { editorWording as word } from '../../test/editor-document-fixtures.ts';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage } from '../../test/editor-harness.tsx';
import { linkedIn } from '../domain/linked-things.ts';
import type { StoredObject, StoredValue } from '../domain/stored-values.ts';
import type { FieldChange } from '../domain/tree-moves.ts';
import { locate } from '../domain/tree.ts';
import { CatalogueStandingContext } from './catalogue-standing.ts';
import { FormRegion } from './FormRegion.tsx';
import { LinkedNamingContext } from './linked-naming.ts';
import { FieldControl } from './PartFormControls.tsx';

afterEach(cleanup);

it('lists only available tab names for the chosen parent and changes the source with a single selector', () => {
    const changes = inspect('bags', { sub: 'tabs', src: { k: 'cat', id: 8 } });
    assert.ok(screen.getByText('editor.block.tabsNow 1 Totes %3'));
    fireEvent.change(screen.getByRole('combobox', { name: word('editor.block.tabs') }), { target: { value: '10' } });
    assert.deepEqual(changes, [{ partId: 'bags', field: 'src', value: { k: 'cat', id: 10 } }]);
});

it('shows zero tabs without an empty list of names when no child qualifies', () => {
    inspect('bags', { sub: 'tabs', src: { k: 'cat', id: 9 } });
    assert.ok(screen.queryByText('editor.tree.tabs.now 0 %2 %3'));
});

it('opens adding under the empty dropdown and explains its plain link', () => {
    const tree = treeOf(storedTree([{ id: 'help', k: 'item', link: { k: 'none' }, sub: 'drop', kids: [] }]));
    const part = tree.parts[0];
    assert.ok(part);
    let adding = false;
    drawInPage(<FormRegion part={part} descriptions={descriptions} parts={tree.parts} onField={() => undefined}
        onBack={() => undefined} onAddBlock={() => { adding = true; }} />);
    assert.ok(screen.getByText(word('editor.block.dropdown')));
    fireEvent.click(screen.getByRole('button', { name: word('editor.block.under') }));
    assert.ok(adding);
});

const descriptions = editorDescriptions();
const screens = {
    code: 'shop', label: 'Shop', current: 'lg',
    bars: [{ name: 'lg', width: 1024 }, { name: 'xl', width: 1280 }, { name: 'wide', width: 1536 }],
};
const catalogue = {
    categories: [
        { id: 7, name: 'Cases', parentId: 8, level: 3, active: true, ownName: false, tabEligible: false, included: true, products: 2 },
        { id: 8, name: 'Bags', parentId: 2, level: 2, active: true, ownName: false, tabEligible: true, included: true, products: 92, url: 'https://shop.test/bags.html' },
        { id: 9, name: 'Totes', parentId: 8, level: 3, active: true, ownName: false, tabEligible: true, included: true, products: 4, url: '/totes.html' },
        { id: 10, name: 'Shoes', parentId: 2, level: 2, active: true, ownName: false, tabEligible: true, included: true, products: 5 },
        { id: 11, name: 'Boots', parentId: 10, level: 3, active: true, ownName: false, tabEligible: true, included: true, products: 5 },
    ],
    pages: [
        { identifier: 'care', title: 'Care', active: true, url: '/help/care' },
        { identifier: 'returns', title: 'Returns', active: false, url: '/returns' },
    ],
};

function inspect(id: string, values: StoredObject = {}, column: StoredObject = {}, locked = false): FieldChange[] {
    const tree = treeOf(storedTree([{
        id: 'bags', k: 'item', link: { k: 'cat', id: 8 }, sub: 'mega',
        kids: [
            { id: 'first', k: 'col', w: 3, bw: { shop: { lg: 4, xl: 3 } }, kids: [], ...column },
            { id: 'second', k: 'col', w: 8, kids: [] },
            { id: 'third', k: 'col', w: 1, hide: { shop: { lg: true } }, kids: [] },
        ],
        ...values,
    }]));
    const part = locate(tree.parts, id)?.part;
    assert.ok(part);
    const changes: FieldChange[] = [];
    drawInPage(
        <CatalogueStandingContext.Provider value={{ kind: 'listed', catalogue }}>
            <FormRegion
                part={part}
                descriptions={descriptions}
                parts={tree.parts}
                screens={screens}
                onBack={() => undefined}
                onField={locked ? null : (change) => void changes.push(change)}
            />
        </CatalogueStandingContext.Provider>
    );

    return changes;
}

it('follows the current category until switched off, then starts with its name', () => {
    const changes = inspect('bags');
    const toggle = screen.getByRole('switch', { name: word('editor.form.follow.cat') });
    assert.equal(toggle.getAttribute('aria-checked'), 'true');
    assert.equal(screen.getByRole('group', { name: 't' }).textContent, 'Bags');
    fireEvent.click(toggle);
    assert.deepEqual(changes, [{ partId: 'bags', field: 't', value: { '*': 'Bags' } }]);
});

it('returns all typed titles to the page and lists the CMS pages by identifier', () => {
    const changes = inspect('bags', { link: { k: 'cms', id: 'care' }, t: { '*': 'Help', de: 'Hilfe' } });
    const toggle = screen.getByRole('switch', { name: word('editor.form.follow.cms') });
    assert.equal(toggle.getAttribute('aria-checked'), 'false');
    fireEvent.click(toggle);
    assert.ok(screen.getByText('/help/care'));
    fireEvent.change(screen.getByRole('combobox', { name: word('editor.form.page') }), { target: { value: 'returns' } });
    assert.deepEqual(changes, [
        { partId: 'bags', field: 't', value: {} },
        { partId: 'bags', field: 'link', value: { k: 'cms', id: 'returns' } },
    ]);
});

it('warns when the page selected is switched off', () => {
    inspect('bags', { link: { k: 'cms', id: 'returns' } });
    assert.ok(screen.getByText(word('editor.form.inactive')));
});

it('shows the categories by name, the products and the address of the chosen one, and stores a numeric reference', () => {
    const changes = inspect('bags');
    const picker = screen.getByRole('combobox', { name: word('editor.form.category') });
    assert.ok(within(picker).getByRole('option', { name: 'Totes' }));
    assert.ok(screen.getByText('/bags.html · editor.form.reference.products.other 92 %2 %3'));
    fireEvent.change(picker, { target: { value: '9' } });
    assert.deepEqual(changes, [{ partId: 'bags', field: 'link', value: { k: 'cat', id: 9 } }]);
});

it('keeps an incomplete address local and explains the nightly check for an outside address', () => {
    const changes = inspect('bags', { link: { k: 'url', u: 'https://shop.test' } });
    const box = screen.getByRole('textbox', { name: word('editor.form.address') });
    assert.ok(screen.getByText(word('editor.form.nightly')));
    fireEvent.input(box, { target: { value: 'https://' } });
    assert.ok(screen.getByText(word('editor.form.invalidAddress')));
    assert.deepEqual(changes, []);
    fireEvent.input(box, { target: { value: '/sale' } });
    assert.deepEqual(changes, [{ partId: 'bags', field: 'link', value: { k: 'url', u: '/sale' } }]);
});

it('shows the held submenu pressed with its description, and the width of what opens closed at the end', () => {
    inspect('bags');
    const kind = screen.getByRole('group', { name: word('editor.form.kind') });
    assert.equal(within(kind).getByRole('button', { pressed: true }).textContent, word('editor.tree.sub.mega'));
    assert.ok(screen.getByText(word('editor.form.sub.mega')));
    const highlight = screen.getByRole('switch', { name: word('editor.form.highlight') });
    const badge = screen.getByRole('textbox', { name: 'badge' });
    const width = screen.getByRole('combobox', { name: 'w' });
    assert.ok(highlight.compareDocumentPosition(badge) & Node.DOCUMENT_POSITION_FOLLOWING);
    const more = screen.getByRole('group', { name: word('editor.block.more') });
    assert.ok(more.contains(width) && !more.hasAttribute('open'));
    assert.ok(badge.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING);
});

it('limits new badges to twelve characters without truncating a saved badge on read', () => {
    const changes = inspect('bags', { badge: 'Previously longer' });
    const badge = screen.getByRole('textbox', { name: 'badge' });
    assert.ok(badge instanceof HTMLInputElement && badge.value === 'Previously longer');
    fireEvent.input(badge, { target: { value: '1234567890123' } });
    assert.deepEqual(changes, [{ partId: 'bags', field: 'badge', value: '123456789012' }]);
});

it('writes the selected radio card value through the field registry', () => {
    const field = descriptions.parts.find((part) => part.code === 'item')?.fields.find((one) => one.name === 'sub');
    assert.ok(field);
    const values: StoredValue[] = [];
    drawInPage(<FieldControl id="shape" field={field} descriptions={descriptions} value="none"
        control="cards" readOnly={false} onChange={(value) => void values.push(value)} />);
    fireEvent.click(screen.getByRole('radio', { name: 'mega' }));
    assert.deepEqual(values, ['mega']);
});

it('puts phones first and hides them without changing other screens or families', () => {
    const changes = inspect('bags', { hide: { shop: { xl: true }, other: { phone: true } } });
    const chips = within(screen.getByRole('group', { name: word('editor.form.shownOn') })).getAllByRole('button');
    const phone = chips[0];
    assert.ok(phone && phone.textContent === word('editor.design.phones'));
    assert.equal(chips[2]?.getAttribute('aria-pressed'), 'false');
    fireEvent.click(phone);
    assert.deepEqual(changes, [{ partId: 'bags', field: 'hide', value: { shop: { xl: true, phone: true }, other: { phone: true } } }]);
});

it('names the column by its effective span and counts only visible siblings on the preview screen', () => {
    inspect('first');
    assert.ok(screen.getByRole('heading', { name: 'editor.form.column 4 %2 %3' }));
    assert.ok(screen.getByText('editor.form.panel lg %2 %3'));
    assert.ok(screen.getByText(/editor.form.used 12 .*editor.form.hidden.one 1/));
});

it('lists the blocks of a column by their headings, and one without a heading by its kind alone', () => {
    const tree = treeOf(storedTree([{ id: 'only', k: 'col', w: 12, kids: [
        { id: 'named', k: 'cats', root: { k: 'cat', id: 8 }, t: { '*': 'By style' } }, { id: 'unnamed', k: 'cats', root: { k: 'cat', id: 8 } },
    ] }]));
    const part = tree.parts[0];
    assert.ok(part);
    drawInPage(<LinkedNamingContext.Provider value={{ learn: () => undefined, linked: linkedIn(
        [{ storeId: 1, reference: { k: 'cat', id: 8 }, name: 'Bags', address: null, products: 92 }], [1]
    ) }}>
        <FormRegion part={part} descriptions={descriptions} parts={tree.parts} screens={screens} onBack={() => undefined}
            onField={() => undefined} onSelect={() => undefined} />
    </LinkedNamingContext.Provider>);
    const rows = screen.getAllByRole('button', { name: /editor.form.open/ }).map((open) => open.parentElement?.textContent);
    assert.deepEqual(rows, ['By stylecats', 'cats']);
});

it('inherits the last width, clears an override and hides a screen without discarding widths', () => {
    const changes = inspect('first', {}, { bw: { shop: { lg: 4, xl: 3 }, other: { sm: 2 } } });
    const table = within(screen.getByRole('table', { name: word('editor.form.table') }));
    assert.ok(table.getByText(word('editor.form.full')));
    assert.ok(table.getByRole('option', { name: 'editor.form.inherit xl 3 %3' }));
    fireEvent.change(table.getByRole('combobox', { name: /widthAt lg/ }), { target: { value: '6' } });
    fireEvent.change(table.getByRole('combobox', { name: /widthAt xl/ }), { target: { value: '' } });
    fireEvent.click(table.getByRole('switch', { name: /shownAt lg/ }));
    assert.deepEqual(changes, [
        { partId: 'first', field: 'bw', value: { shop: { lg: 6, xl: 3 }, other: { sm: 2 } } },
        { partId: 'first', field: 'bw', value: { shop: { lg: 4 }, other: { sm: 2 } } },
        { partId: 'first', field: 'hide', value: { shop: { lg: true } } },
    ]);
});

it('sets the base width on the first breakpoint of a plain column and an override above it', () => {
    const changes = inspect('first', {}, { bw: {} });
    fireEvent.change(screen.getByRole('combobox', { name: /widthAt lg/ }), { target: { value: '12' } });
    fireEvent.change(screen.getByRole('combobox', { name: /widthAt xl/ }), { target: { value: '1' } });
    assert.deepEqual(changes, [
        { partId: 'first', field: 'w', value: 12 },
        { partId: 'first', field: 'bw', value: { shop: { xl: 1 } } },
    ]);
});

it('locks hidden widths until shown and removes the last hidden screen', () => {
    const changes = inspect('first', {}, { hide: { shop: { xl: true } } });
    assert.ok(screen.getByRole('combobox', { name: /widthAt xl/ }).hasAttribute('disabled'));
    fireEvent.click(screen.getByRole('switch', { name: /shownAt xl/ }));
    assert.deepEqual(changes, [{ partId: 'first', field: 'hide', value: {} }]);
});

it('allows viewing the screen table without editing', () => {
    inspect('first', {}, {}, true);
    const table = within(screen.getByRole('table'));
    assert.equal(table.queryAllByRole('switch').length + table.queryAllByRole('combobox').length, 0);
    assert.deepEqual(
        table.getAllByRole('row').slice(2).map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent)),
        [4, 3, 3].map((width) => [`editor.tree.column.width ${String(width)} %2 %3`, word('editor.form.yes')])
    );
});

it('reports remaining twelfths when a panel is short and wrapping when it is overfull', () => {
    inspect('bags', {}, { w: 3, bw: {} });
    assert.ok(screen.getByText('editor.form.left 11 1 %3'));
    cleanup();
    inspect('bags', {}, { w: 5, bw: {} });
    assert.ok(screen.getByText('editor.form.overflow 13 %2 %3'));
});
