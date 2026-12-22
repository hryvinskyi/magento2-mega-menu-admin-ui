/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/preact';
import {
    campaignVersion, draftVersion, editorData, editorWording as word, lumaFamily,
} from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, expandRow } from '../../test/editor-harness.tsx';
import { designedKinds } from '../../test/own-design-fixtures.ts';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import { locate } from '../domain/tree.ts';

afterEach(cleanup);

const menu = () => treeOf(storedTree([{
    id: 'bags', k: 'item', link: { k: 'none' }, t: { '*': 'Bags' }, sub: 'mega',
    ds: { c: '#123456', ch: '#abcdef', bg: '#224466', bgh: '#112233' },
    kids: [{
        id: 'column', k: 'col', w: 4, ds: { bg: '#ffeecc' },
        kids: [{ id: 'care', k: 'links', ds: { h: { c: '#113355' }, l: { c: '#223344', ch: '#114466' } } }],
    }],
}]));

const tab = (name: string): void => void fireEvent.click(screen.getByRole('button', { name: word(name) }));

async function openPart(id: string) {
    const editor = drawEditor(editorData({
        partKinds: designedKinds(),
        families: [lumaFamily(), {
            ...lumaFamily(), code: 'other', label: 'Other',
            colours: { ink: '#eeeeee', bar: '#111111', panel: '#333333', soft: '#cccccc', accent: '#cc3333' },
        }],
        stores: ['standard', 'other'].map((family, index) => ({
            id: index + 1, name: family, family, heldBy: null, today: '2026-12-10',
            code: family, locale: 'en_GB', isDefault: index === 0,
        })),
    }));
    await editor.read(menu());
    if (id === 'care') {
        expandRow('column');
    }
    const row = screen.getAllByRole('treeitem').find((item) => item.dataset['partId'] === id);
    assert.ok(row, id);
    fireEvent.click(row);
    tab('editor.tabs.design');

    return editor;
}

function clear(scope: HTMLElement, field: string): void {
    const button = within(scope).getByRole('button', { name: new RegExp(field + '.*editor.partDesign.backTo') });
    button.focus();
    fireEvent.click(button);
}

const picker = (scope: HTMLElement, label: string): string =>
    within(scope).getByLabelText<HTMLInputElement>(new RegExp('editor.partDesign.pickColour ' + label)).value;

it('pairs title and background with their hover colours in reading order and returns focus to the cleared hex box', async () => {
    await openPart('bags');
    const title = screen.getByRole('group', { name: 'Its own colour On hover' });
    const fill = screen.getByRole('group', { name: 'Background Background on hover' });
    const colours = (row: HTMLElement) => within(row).getAllByRole<HTMLInputElement>('textbox').map((box) => box.value);
    assert.deepEqual([colours(title), colours(fill)], [['#123456', '#abcdef'], ['#224466', '#112233']]);
    clear(title, 'On hover');
    assert.ok(document.activeElement === within(title).getByRole('textbox', { name: 'On hover' }));
    assert.equal(picker(title, 'On hover'), '#123456');
    clear(title, 'Its own colour');
    assert.equal(picker(document.body, 'On hover'), '#333333');
    assert.equal(document.activeElement?.textContent, word('editor.partDesign.menus'));
    assert.ok(screen.getByRole('group', { name: 'Background Background on hover' }));
});

it('restores a column to the selected store view’s panel and removes its last override', async () => {
    const editor = await openPart('column');
    fireEvent.change(screen.getByRole('combobox', { name: word('editor.version.storeView') }), { target: { value: '2' } });
    assert.ok(screen.getByRole('heading', { name: /editor.form.column 4 / }));
    clear(document.body, 'Background');
    assert.equal(picker(document.body, 'Background'), '#333333');
    act(() => editor.time.advance(SAVE_AFTER_MS));
    const saved = editor.saves.at(-1);
    assert.ok(saved);
    const column = locate(saved.tree.parts, 'column');
    assert.ok(column && !('ds' in column.part.values));
});

it('clears only the nested link hover colour and keeps the heading and link ink', async () => {
    const editor = await openPart('care');
    const links = screen.getByRole('group', { name: 'Links' });
    const pair = within(links).getByRole('group', { name: 'Colour On hover' });
    clear(pair, 'On hover');
    assert.equal(picker(pair, 'On hover'), '#223344');
    assert.ok(screen.getByRole('combobox', { name: word('editor.partDesign.padding') }));
    act(() => editor.time.advance(SAVE_AFTER_MS));
    const saved = editor.saves.at(-1);
    assert.ok(saved);
    assert.deepEqual(locate(saved.tree.parts, 'care')?.part.values['ds'], { h: { c: '#113355' }, l: { c: '#223344' } });
});

it('describes the accent choices with their current contrast including a low-contrast warning', async () => {
    const editor = drawEditor(editorData());
    await editor.read(menu());
    tab('editor.tabs.design');
    const palette = screen.getByRole('group', { name: word('editor.design.accentField') });
    const contrast = () => document.getElementById(palette.getAttribute('aria-describedby') ?? '')?.textContent;
    assert.match(contrast() ?? '', /editor.design.contrastOk/);
    fireEvent.click(within(palette).getByRole('button', { name: 'Apricot' }));
    assert.match(contrast() ?? '', /editor.design.contrastLow/);
});

it('keeps the regular design and placement visible and locked when a campaign is chosen', async () => {
    const editor = drawEditor(editorData({ versions: [draftVersion(), campaignVersion()], partKinds: designedKinds() }));
    await editor.read(menu());
    fireEvent.change(screen.getByRole('combobox', { name: word('editor.version.label') }), { target: { value: '40' } });
    await editor.read(menu(), 2);
    tab('editor.tabs.place');
    const views = screen.getByRole('group', { name: word('editor.placement.storeViews') });
    const note = document.getElementById(views.getAttribute('aria-describedby') ?? '');
    assert.equal(note?.textContent, word('editor.placement.note'));
    assert.ok(within(views).getByRole('switch', { name: 'English' }).hasAttribute('disabled'));
    assert.ok(screen.getAllByRole('radio').every((radio) => radio.hasAttribute('disabled')));
    tab('editor.tabs.design');
    assert.ok(screen.getByRole('textbox', { name: word('editor.design.accentHex') }).hasAttribute('disabled'));
    assert.ok(screen.getByRole('switch', { name: word('editor.design.bottom') }).hasAttribute('disabled'));
    tab('editor.tabs.items');
    fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));
    tab('editor.tabs.design');
    assert.ok(screen.getByRole('textbox', { name: 'Its own colour' }).hasAttribute('disabled'));
    assert.equal(screen.queryAllByRole('button', { name: /editor.partDesign.backTo/ }).length, 0);
});
