/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { editorData, editorWording } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor } from '../../test/editor-harness.tsx';
import { SAVE_AFTER_MS } from '../application/autosave.ts';

afterEach(cleanup);

const stores = [
    { id: 1, code: 'en', name: 'English', locale: 'en_GB', isDefault: true, family: 'standard', heldBy: null, today: '2026-12-10' },
    { id: 2, code: 'trade', name: 'Trade', locale: 'en_US', isDefault: false, family: 'standard', heldBy: null, today: '2026-12-10' },
];
const trade = () => fireEvent.change(screen.getByRole('combobox', { name: editorWording('editor.version.storeView') }),
    { target: { value: '2' } });
const link = { k: 'cat', id: 11 };
const category = { id: 11, parentId: 2, level: 1, name: 'Bags', products: 0, active: true,
    ownName: false, included: true, tabEligible: true };
const catalogue = { categories: [category], pages: [] };
const titles = { '*': 'Handbags', trade: 'Wholesale' };

it('edits and clears an existing same-language override without changing shared wording', async () => {
    const editor = drawEditor(editorData({ stores }));
    await editor.read(treeOf({ v: 1, kids: [{ id: 'bags', k: 'item', link, sub: 'none', t: titles }] }));
    trade();
    const row = screen.getByRole('treeitem');
    assert.equal(row.querySelector('.mega-menu-tree__name')?.textContent, 'Wholesale');
    fireEvent.click(row);
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Title' });
    assert.equal(input.value, 'Wholesale');
    fireEvent.input(input, { target: { value: 'Bulk' } });
    act(() => editor.time.advance(SAVE_AFTER_MS));
    assert.deepEqual(editor.saves[0]?.tree.parts[0]?.values['t'], { '*': 'Handbags', trade: 'Bulk' });
    await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
    fireEvent.input(input, { target: { value: '' } });
    act(() => editor.time.advance(SAVE_AFTER_MS));
    assert.deepEqual(editor.saves[1]?.tree.parts[0]?.values['t'], { '*': 'Handbags' });
    assert.equal(input.value, 'Handbags');
});

it('refreshes generated names on a store switch even with the same catalogue and tree', async () => {
    const editor = drawEditor(editorData({ stores }), { catalogue: { of: async () => catalogue } });
    await editor.read(treeOf({ v: 1, kids: [
        { id: 'all', k: 'cats', root: { k: 'root' }, ov: [{ cat: link, t: titles }] },
    ] }));
    const name = () => document.querySelector('.mega-menu-tree__row--auto .mega-menu-tree__name')?.textContent;
    assert.equal(name(), 'Handbags');
    trade();
    await waitFor(() => assert.equal(name(), 'Wholesale'));
});

it('keeps the inherited linked name without repeating the identical default in the title help', async () => {
    const linked = stores.map(store => ({ storeId: store.id, reference: link, name: 'Bags', address: null, products: 0 }));
    const editor = drawEditor(editorData({ stores, linked }), { catalogue: { of: async () => catalogue } });
    await editor.read(treeOf({ v: 1, kids: [{ id: 'bags', k: 'item', link, sub: 'none' }] }));
    trade();
    fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));
    assert.equal(screen.getByRole('group', { name: 'Title' }).textContent, 'Bags');
    assert.doesNotMatch(screen.getByText(/editor\.form\.rename\.cat/).textContent ?? '', /English: Bags/);
});
