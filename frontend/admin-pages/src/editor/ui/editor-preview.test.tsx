/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The preview inside the editor's island, as the document the server prints draws it: the frame is drawn from the
 * addresses that document carries, with the store views named as the page lists them, and a preview that cannot be
 * shown leaves the rest of the screen working.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, fireEvent, screen } from '@testing-library/preact';
import { editorData, editorWording, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor } from '../../test/editor-harness.tsx';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

const ENGLISH = 'https://shop.test/en/mega_menu/preview/index/?menu=7&store=1&sig=a1';
const GERMAN = 'https://shop.test/de/mega_menu/preview/index/?menu=7&store=2&sig=b2';

/** The mark the render of a draft puts on everything it posts, as that render writes it. */
const FROM_THE_PREVIEW = 'hryvinskyi:mega-menu-preview';

describe('the preview in the editor', () => {
    it('is drawn from the document’s addresses for the store views the menu serves, named as the page lists them', async () => {
        const editor = drawEditor(editorData({
            previews: [{ storeId: 1, address: ENGLISH }, { storeId: 2, address: GERMAN }],
        }));

        await editor.read(treeOf(storedBar()));

        assert.equal(editor.container.querySelector('iframe')?.getAttribute('src'), ENGLISH);
        const picker = screen.getByRole('combobox', { name: worded('editor.preview.store') });
        assert.deepEqual([...picker.querySelectorAll('option')].map((option) => option.textContent), ['English', 'Deutsch']);
        assert.deepEqual([...editor.missing], [], 'every phrase the island asked for is one the page ships');
    });

    it('says the storefront would not show it, while the tree beside it goes on working', async () => {
        const editor = drawEditor(editorData({ previews: [{ storeId: 1, address: ENGLISH }] }));
        editor.frameShows('unreadable');
        await editor.read(treeOf(storedBar()));

        const frame = editor.container.querySelector('iframe');
        assert.ok(frame !== null);
        fireEvent.load(frame);

        assert.ok(screen.getByText(worded('editor.preview.refused')));
        assert.ok(screen.getByText('editor.tree.count.other 2 %2 %3'), 'the menu is still on the screen');
        assert.deepEqual(editor.errors, []);
    });
});

describe('what a person does in the preview', () => {
    it('chooses in the tree the part they clicked, and marks the item whose submenu the preview shows', async () => {
        const editor = drawEditor(editorData({ previews: [{ storeId: 1, address: ENGLISH }] }));
        await editor.read(treeOf(storedBar()));
        const frame = editor.container.querySelector('iframe');
        assert.ok(frame !== null);
        // The browser hands every message the window it was posted from; this frame's own is the one the editor hears.
        Object.defineProperty(frame, 'contentWindow', { value: window, configurable: true });
        fireEvent.load(frame);
        const says = async (data: unknown): Promise<void> => {
            await act(() => void window.dispatchEvent(
                new MessageEvent('message', { data, origin: new URL(ENGLISH).origin, source: window })
            ));
        };

        await says({ mega: FROM_THE_PREVIEW, says: 'submenuShown', part: 'i_bags' });

        const bags = screen.getByRole('treeitem', { name: /Bags/ });
        assert.ok(bags.getAttribute('aria-current') === 'true', 'the item whose submenu the preview shows is marked');

        await says({ mega: FROM_THE_PREVIEW, says: 'partClicked', part: 'i_sale' });

        // A part chosen in the preview is the screen's choice, so its settings open in the menu's place as they do
        // when its row is clicked.
        assert.ok(
            screen.getByRole('heading', { name: 'Sale' }),
            'the part clicked in the preview is the one whose settings open'
        );
        assert.deepEqual(editor.errors, []);
    });
});
