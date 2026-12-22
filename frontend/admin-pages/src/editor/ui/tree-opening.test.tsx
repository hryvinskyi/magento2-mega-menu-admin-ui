/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { partClicked } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import {
    describedCategoryGroup, describedItem, describedKind, describedLinks, editorData,
} from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, testPage } from '../../test/editor-harness.tsx';
import { connectFrame } from '../../test/frame-channel.ts';
import type { StoredValue } from '../domain/stored-values.ts';

afterEach(cleanup);

const { t } = testPage().translator;
const group = { id: 'later', k: 'cats', root: { k: 'root' }, rest: true };
const plain = { id: 'first', k: 'item', link: { k: 'none' }, sub: 'none', t: { '*': 'Home' } };
const panel = {
    id: 'shop', k: 'item', link: { k: 'none' }, sub: 'mega', t: { '*': 'Shop' },
    kids: [{ id: 'shelf', k: 'col', w: 4, kids: [
        { id: 'care', k: 'links', t: { '*': 'Care', de: 'Pflege' }, kids: [] },
        { id: 'more', k: 'links', kids: [] },
    ] }],
};
const drop = {
    id: 'help', k: 'item', link: { k: 'none' }, sub: 'drop',
    kids: [{ ...plain, id: 'contact', t: { '*': 'Contact' } }],
};

async function openMenu(parts: readonly StoredValue[]) {
    const editor = drawEditor(editorData({
        partKinds: [describedItem(), describedLinks(), describedCategoryGroup(),
            describedKind({ code: 'col', places: ['panel'], placeOfChildren: 'column' })],
        previews: [1, 2].map(storeId => ({ storeId, address: 'https://shop.test/' + storeId })),
    }), { catalogue: { of: async () => ({ categories: [], pages: [] }) } });
    await editor.read(treeOf(storedTree(parts)));
    return editor;
}

function row(id: string) {
    const found = screen.getAllByRole('treeitem').find(item => item.dataset['partId'] === id);
    assert.ok(found, 'visible row for ' + id);
    return found;
}

const expanded = () => screen.getAllByRole('treeitem', { expanded: true }).map(item => item.dataset['partId']);
const back = () => fireEvent.click(screen.getByRole('button', { name: t('editor.tabs.backToItems') }));
const toggle = (id: string) => fireEvent.click(within(row(id)).getByRole('button', { name: /editor\.tree\.(expand|collapse)/ }));

it('opens only the first submenu and lets the user reveal the automatic lines separately', async () => {
    await openMenu([plain, group, panel, drop]);
    assert.deepEqual(expanded(), ['shop']);
    toggle('later');
    assert.ok(screen.getByText(t('editor.tree.group.emptyRest')));
});

it('opens just the first category group when the bar has groups and plain links', async () => {
    await openMenu([{ ...group, id: 'catalogue', rest: false }, group, plain]);
    assert.deepEqual(expanded(), ['catalogue']);
    assert.ok(screen.getByText(t('editor.tree.group.empty')));
});

it('names a responsive column by its immediate blocks in the chosen language and keeps its inspector heading', async () => {
    await openMenu([panel]);
    fireEvent.change(screen.getByRole('combobox', { name: t('editor.version.storeView') }), { target: { value: '2' } });
    assert.equal(row('shelf').querySelector('.mega-menu-tree__name')?.textContent, 'Pflege, Links');
    fireEvent.click(row('shelf'));
    assert.ok(screen.getByRole('heading', { name: t('editor.form.column', 4) }));
});

it('leaves the keyboard on the block of a link picked in the preview, since a link has no row of its own', async () => {
    const linked = { ...panel, kids: [{ id: 'shelf', k: 'col', w: 4, kids: [
        { id: 'care', k: 'links', t: { '*': 'Care' }, kids: [{ ...plain, id: 'wash', t: { '*': 'Washing' } }] },
    ] }] };
    const editor = await openMenu([linked]);
    const { report } = await connectFrame(editor.container);
    await report(partClicked('wash'));
    back();
    assert.equal(screen.getAllByRole('treeitem').some(item => item.dataset['partId'] === 'wash'), false);
    assert.equal(document.activeElement?.getAttribute('data-part-id'), 'care');
});

it('restores focus to a deep preview pick while preserving unrelated manual toggles', async () => {
    const editor = await openMenu([drop, panel, group]);
    const { report } = await connectFrame(editor.container);
    toggle('help');
    toggle('later');
    await report(partClicked('care'));
    back();
    assert.equal(document.activeElement?.getAttribute('data-part-id'), 'care');
    assert.deepEqual(expanded(), ['shop', 'shelf', 'later']);
    assert.equal(row('care').tabIndex, 0);
    assert.equal(screen.getAllByRole('treeitem').filter(item => item.tabIndex === 0).length, 1);
});
