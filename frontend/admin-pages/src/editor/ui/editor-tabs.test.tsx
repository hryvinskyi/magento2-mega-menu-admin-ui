/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The three tabs of the menu's column, through the real screen: Items holds the tree or the settings of the picked
 * part, Design the menu's own Design or the picked part's, Placement its card. The tree is on Items alone, so on the
 * other two a part is picked in the preview: on Design the tab stays, for that part; on Placement the pick goes to
 * Items, where its settings are. The line under the preview says what a click in it does on the tab that is open.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { createTestGlyphs } from '@hryvinskyi/admin-ui/testing';
import { partClicked } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { editorData, editorWording, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, drawInPage, type DrawnEditor } from '../../test/editor-harness.tsx';
import { EditorTabs } from './EditorTabs.tsx';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

const ENGLISH = 'https://shop.test/en/mega_menu/preview/index/?menu=7&store=1&sig=a1';

const tab = (key: string): HTMLElement => screen.getByRole('button', { name: worded(key) });

/** The editor open on a bar of two items, with a preview whose clicks the screen hears. */
async function opened(): Promise<DrawnEditor> {
    const editor = drawEditor(editorData({ previews: [{ storeId: 1, address: ENGLISH }] }));
    await editor.read(treeOf(storedBar()));
    const frame = editor.container.querySelector('iframe');
    assert.ok(frame !== null, 'the preview is drawn');
    // The browser hands every message the window it was posted from; this frame's own is the one the editor hears.
    Object.defineProperty(frame, 'contentWindow', { value: window, configurable: true });
    fireEvent.load(frame);

    return editor;
}

/** A person clicks a part in the preview. */
async function clickedInPreview(partId: string): Promise<void> {
    await act(() => void window.dispatchEvent(new MessageEvent('message', {
        data: partClicked(partId),
        origin: new URL(ENGLISH).origin,
        source: window,
    })));
}

describe('the tabs of the menu’s column', () => {
    it('say what they choose, and open on Items with the menu’s tree', async () => {
        const editor = await opened();

        assert.ok(screen.getByRole('group', { name: worded('editor.tabs.label') }));
        assert.equal(tab('editor.tabs.items').getAttribute('aria-pressed'), 'true');
        assert.ok(screen.getByRole('treeitem', { name: /Bags/ }));
        assert.deepEqual([...editor.missing], [], 'every phrase the tabs asked for is one the page ships');
    });

    it('show the Design of the menu on Design, and no tree', async () => {
        await opened();

        fireEvent.click(tab('editor.tabs.design'));

        assert.ok(screen.getByRole('heading', { name: worded('editor.design.title') }));
        assert.equal(screen.queryAllByRole('treeitem').length, 0);
    });

    it('show the Placement card on Placement, and no tree', async () => {
        await opened();

        fireEvent.click(tab('editor.tabs.place'));

        assert.ok(screen.getByRole('heading', { name: worded('editor.placement.title') }));
        assert.equal(screen.queryAllByRole('treeitem').length, 0);
    });
});

describe('each tab of the column', () => {
    it('draws the glyph of what it chooses before its name', () => {
        const glyphs = createTestGlyphs(['account_tree', 'palette', 'pin_drop']);
        drawInPage(<glyphs.Provider><EditorTabs tab="items" onTab={() => undefined}>{null}</EditorTabs></glyphs.Provider>);

        const drawn = (key: string): string | null | undefined =>
            tab(key).querySelector('path')?.getAttribute('d');
        assert.deepEqual(
            [drawn('editor.tabs.items'), drawn('editor.tabs.design'), drawn('editor.tabs.place')],
            [glyphs.glyphPath('account_tree'), glyphs.glyphPath('palette'), glyphs.glyphPath('pin_drop')]
        );
        assert.ok(within(screen.getByRole('group', { name: worded('editor.tabs.label') })).getAllByRole('button').length === 3);
    });
});

describe('a part picked in the preview', () => {
    it('on Design stays on Design, for that part, until its way back shows the menu’s Design again', async () => {
        await opened();
        fireEvent.click(tab('editor.tabs.design'));

        await clickedInPreview('i_sale');

        assert.equal(tab('editor.tabs.design').getAttribute('aria-pressed'), 'true');
        assert.ok(screen.getByRole('heading', { name: 'Sale' }), 'the pane is the picked part’s');
        fireEvent.click(screen.getByRole('button', { name: worded('editor.tabs.backToDesign') }));
        assert.ok(screen.getByRole('heading', { name: worded('editor.design.title') }));
        assert.equal(tab('editor.tabs.design').getAttribute('aria-pressed'), 'true');
    });

    it('on Placement goes to Items, where its settings open', async () => {
        await opened();
        fireEvent.click(tab('editor.tabs.place'));

        await clickedInPreview('i_sale');

        assert.equal(tab('editor.tabs.items').getAttribute('aria-pressed'), 'true');
        assert.ok(screen.getByRole('heading', { name: 'Sale' }));
        assert.ok(screen.getByRole('button', { name: worded('editor.tabs.backToItems') }), 'the settings’ way back');
    });
});

describe('the line under the preview', () => {
    it('follows the tab and the part that is picked', async () => {
        await opened();

        assert.ok(screen.getByText(worded('editor.preview.note.itemsNone')));
        fireEvent.click(tab('editor.tabs.design'));
        assert.ok(screen.getByText(worded('editor.preview.note.designMenu')));
        await clickedInPreview('i_sale');
        assert.ok(screen.getByText(worded('editor.preview.note.designPart')));
    });
});
