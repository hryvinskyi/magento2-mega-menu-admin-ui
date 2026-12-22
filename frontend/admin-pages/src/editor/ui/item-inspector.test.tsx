/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The inspector of an item inside the editor: a choice that changes more than one field goes through whole, and what a
 * change takes out of the menu can be put back.
 */
import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import {
    describedField, describedItem, describedKind, describedLinks, describedReferences, describedSubmenus, editorData, editorWording,
} from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, type DrawnEditor } from '../../test/editor-harness.tsx';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import { locate } from '../domain/tree.ts';

afterEach(cleanup);

const worded = (key: string, ...values: readonly (string | number)[]): string =>
    values.reduce<string>((text, value, at) => text.replace(`%${String(at + 1)}`, String(value)), editorWording(key));
const category = (id: number, name: string, parentId = 2) => ({
    id, parentId, level: 2, products: 3, name, url: '/' + name, active: true, ownName: false, tabEligible: true, included: true,
});
const catalogue = {
    categories: [category(8, 'Bags'), category(9, 'Totes', 8), category(12, 'Shoes')],
    pages: [],
};
const describedColumn = describedKind({
    code: 'col', places: ['panel'], placeOfChildren: 'column', startingValues: { w: 12 },
    fields: [describedField({ name: 'w', label: 'Width', type: 'number', minimum: 1, maximum: 12, required: true })],
});

async function inspect(items: readonly StoredObject[], row = 0, mayChange = true): Promise<DrawnEditor> {
    const editor = drawEditor(editorData({
        partKinds: [describedItem(), describedColumn, describedLinks()], submenuShapes: describedSubmenus(),
        referenceKinds: describedReferences(), may: { change: mayChange, publish: false },
    }), { catalogue: { of: async () => catalogue } });
    await editor.read(treeOf(storedTree(items)));
    await waitFor(() => assert.ok(screen.getAllByRole('treeitem')[row]));
    fireEvent.click(screen.getAllByRole('treeitem')[row] ?? document.body);
    await act(async () => undefined);

    return editor;
}

const saved = (editor: DrawnEditor, id = 'it1') => {
    act(() => editor.time.advance(SAVE_AFTER_MS));
    const part = locate(editor.saves.at(-1)?.tree.parts ?? [], id)?.part;
    assert.ok(part, 'the draft changed');

    return part;
};
const item = (more: StoredObject = {}): StoredObject => ({ id: 'it1', k: 'item', link: { k: 'cat', id: 8 }, sub: 'none', ...more });
const leadsTo = () => screen.getAllByRole('combobox').find((select) => within(select).queryByRole('option', { name: 'A category' }));
const lead = (code: string) => void fireEvent.change(leadsTo() ?? document.body, { target: { value: code } });
const kinds = () => within(leadsTo() ?? document.body).getAllByRole('option').map((option) => option.getAttribute('value'));
const press = (name: string) => void fireEvent.click(screen.getByRole('button', { name }));

it('keeps its name when it is to lead to an address, which stays marked until it is one', async () => {
    const editor = await inspect([item()]);
    lead('url');

    const address = screen.getByRole('textbox', { name: worded('editor.form.address') });
    assert.ok(address instanceof HTMLInputElement && address.value === 'https://');
    assert.ok(screen.getByText(worded('editor.form.invalidAddress')));
    fireEvent.input(address, { target: { value: 'https://shop.test/sale' } });
    assert.ok(screen.queryByText(worded('editor.form.invalidAddress')) === null);
    assert.deepEqual(saved(editor).values, { link: { k: 'url', u: 'https://shop.test/sale' }, sub: 'none', t: { '*': 'Bags' } });
});

it('leads at once to the first category that no item leads to yet', async () => {
    const editor = await inspect([item({ link: { k: 'url', u: '/sale' }, t: { '*': 'Sale' } }), item({ id: 'it2' })]);
    lead('cat');

    assert.deepEqual(saved(editor).values['link'], { k: 'cat', id: 12 });
});

it('may lead nowhere in the bar, and nowhere else', async () => {
    const bar = [item({ sub: 'drop', kids: [item({ id: 'inner' })] })];
    await inspect(bar);
    assert.ok(kinds().includes('none'));
    cleanup();
    await inspect(bar, 1);

    assert.ok(kinds().includes('url') && !kinds().includes('none'));
});

it('has its submenu and its emphasis in the open in the bar, and among the closed settings under another item', async () => {
    const bar = [item({ sub: 'drop', kids: [item({ id: 'inner' })] })];
    const closed = () => {
        const more = screen.queryByRole('group', { name: worded('editor.block.more') });

        return [worded('editor.form.kind'), 'Badge'].map((name) =>
            [screen.queryAllByLabelText(name).length, more ? within(more).queryAllByLabelText(name).length : 0]);
    };
    await inspect(bar);
    assert.deepEqual(closed(), [[1, 0], [1, 0]]);
    cleanup();
    await inspect(bar, 1);

    assert.deepEqual(closed(), [[1, 1], [1, 1]]);
});

it('says what a change of its submenu took out, and puts it back', async () => {
    const column = { id: 'col', k: 'col', w: 12, kids: [{ id: 'links', k: 'links', t: { '*': 'Help' }, kids: [] }] };
    const editor = await inspect([item({ sub: 'mega', kids: [column] })]);
    press(worded('editor.form.none'));

    const said = screen.getByText(new RegExp('^' + 'editor.undo.takenOut.one'.replaceAll('.', '\\.')));
    assert.match(said.textContent ?? '', /editor\.undo\.name Help/);
    assert.deepEqual(saved(editor).children, []);
    await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
    press(worded('editor.block.undo'));
    assert.equal(saved(editor, 'links').kind, 'links');
});

it('shows an admin who may only look the settings as text', async () => {
    await inspect([item({ badge: 'New' })], 0, false);
    const pane = within(screen.getByRole('heading', { name: 'Bags' }).closest('section') ?? document.body);

    assert.deepEqual(['textbox', 'combobox', 'switch'].filter((role) => pane.queryAllByRole(role).length > 0), []);
    assert.equal(pane.getByRole('group', { name: worded('editor.form.kind') }).textContent, worded('editor.form.none'));
    assert.ok(pane.getByText('New'));
});
