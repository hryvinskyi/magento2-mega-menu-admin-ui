/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The preview inside the editor's island, as the document the server prints draws it: the frame is drawn from the
 * addresses that document carries, for the store view the screen is looked at in, and a preview that cannot be shown
 * leaves the rest of the screen working.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, fireEvent, screen } from '@testing-library/preact';
import { partClicked, partsHidden, submenuShown } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { editorData, editorWording, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, type DrawnEditor, type ViewAsPorts } from '../../test/editor-harness.tsx';
import type { PreviewAddressing } from '../application/view-as.ts';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

const ENGLISH = 'https://shop.test/en/mega_menu/preview/index/?menu=7&store=1&sig=a1';
const GERMAN = 'https://shop.test/de/mega_menu/preview/index/?menu=7&store=2&sig=b2';

describe('the preview in the editor', () => {
    it('is drawn from the document’s address for the first store view the menu serves', async () => {
        const editor = drawEditor(editorData({
            previews: [{ storeId: 1, address: ENGLISH }, { storeId: 2, address: GERMAN }],
        }));

        await editor.read(treeOf(storedBar()));

        assert.equal(editor.container.querySelector('iframe')?.getAttribute('src'), ENGLISH);
        assert.deepEqual([...editor.missing], [], 'every phrase the island asked for is one the page ships');
    });

    it('draws the storefront at the first desktop width at which the previewed store view’s theme shows a bar', async () => {
        // The page's document names the store view's theme family: bar from m (768), then l (1024) and xl (1440).
        const editor = drawEditor(editorData({ previews: [{ storeId: 1, address: ENGLISH }] }));

        await editor.read(treeOf(storedBar()));

        assert.equal(editor.container.querySelector('iframe')?.style.width, '1024px');
    });

    it('says the storefront would not show it, while the tree beside it goes on working', async () => {
        const editor = drawEditor(editorData({ previews: [{ storeId: 1, address: ENGLISH }] }));
        editor.frameShows('unreadable');
        await editor.read(treeOf(storedBar()));

        const frame = editor.container.querySelector('iframe');
        assert.ok(frame !== null);
        fireEvent.load(frame);

        assert.ok(screen.getByText(worded('editor.preview.refused')));
        assert.ok(screen.getByText('editor.tree.summary.other 0 2 %3'), 'the menu is still on the screen');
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

        await says(submenuShown('i_bags'));

        const bags = screen.getByRole('treeitem', { name: /Bags/ });
        assert.ok(bags.getAttribute('aria-current') === 'true', 'the item whose submenu the preview shows is marked');

        await says(partClicked('i_sale'));

        // A part chosen in the preview is the screen's choice, so its settings open in the menu's place as they do
        // when its row is clicked.
        assert.ok(
            screen.getByRole('heading', { name: 'Sale' }),
            'the part clicked in the preview is the one whose settings open'
        );
        assert.deepEqual(editor.errors, []);
    });

    it('chooses the part clicked in the frame still shown while the next drawing loads over it', async () => {
        const editor = drawEditor(editorData({
            previews: [{ storeId: 1, address: ENGLISH }, { storeId: 2, address: GERMAN }],
        }));
        await editor.read(treeOf(storedBar()));
        const shown = editor.container.querySelector('iframe');
        assert.ok(shown !== null);
        const shownWindow = { name: 'the window of the frame shown' };
        Object.defineProperty(shown, 'contentWindow', { value: shownWindow, configurable: true });
        fireEvent.load(shown);
        fireEvent.change(screen.getByRole('combobox', { name: worded('editor.version.storeView') }), { target: { value: '2' } });
        assert.equal(editor.container.querySelectorAll('iframe').length, 2, 'the next drawing loads over the one shown');

        const clicked = new MessageEvent('message', { data: partClicked('i_sale'), origin: new URL(ENGLISH).origin });
        // The browser names the window a message was posted from: the frame still shown, not the one loading.
        Object.defineProperty(clicked, 'source', { value: shownWindow });
        await act(() => void window.dispatchEvent(clicked));

        assert.ok(screen.getByRole('heading', { name: 'Sale' }), 'the pick made in the frame shown is not lost');
        assert.deepEqual(editor.errors, []);
    });
});

describe('the visit the preview is drawn for, in the editor', () => {
    const says = async (data: unknown): Promise<void> => {
        await act(() => void window.dispatchEvent(
            new MessageEvent('message', { data, origin: new URL(ENGLISH).origin, source: window })
        ));
    };

    /** The editor with its frame ready to be heard from. */
    async function drawn(ports: ViewAsPorts = {}): Promise<DrawnEditor> {
        const editor = drawEditor(editorData({ previews: [{ storeId: 1, address: ENGLISH }] }), ports);
        await editor.read(treeOf(storedBar()));
        const frame = editor.container.querySelector('iframe');
        assert.ok(frame !== null);
        Object.defineProperty(frame, 'contentWindow', { value: window, configurable: true });
        fireEvent.load(frame);

        return editor;
    }

    it('marks in the tree the parts the render left out, and says in the part’s settings why it is not in the preview', async () => {
        await drawn();

        await says(partsHidden(['i_sale']));

        const sale = screen.getByRole('treeitem', { name: /Sale/ });
        assert.equal(sale.getAttribute('data-muted'), 'true');
        assert.ok(sale.querySelector(`[aria-label="${worded('editor.rule.markHidden')}"]`) !== null);
        assert.equal(screen.getByRole('treeitem', { name: /Bags/ }).getAttribute('data-muted'), null);
        fireEvent.click(sale);
        const notice = screen.getByText('editor.rule.hiddenToday NOT LOGGED IN %2 %3');
        const head = screen.getByRole('heading', { name: 'Sale' }).closest('[data-pane-head]');
        assert.ok(head?.nextElementSibling?.firstElementChild?.contains(notice), 'the hidden notice comes first under the head');

        fireEvent.click(screen.getByRole('button', { name: worded('editor.tabs.backToItems') }));
        await says(partsHidden([]));

        assert.equal(screen.getByRole('treeitem', { name: /Sale/ }).getAttribute('data-muted'), null, 'a render that hides nothing unmarks it');
    });

    it('loads a frame at the address the server signed when the group looked at is changed', async () => {
        const signed = 'https://shop.test/en/mega_menu/preview/index/?menu=7&store=1&group=2&sig=q7';
        const addressing: PreviewAddressing = { addressOf: () => Promise.resolve(signed) };
        const editor = await drawn({ addressing });

        fireEvent.change(screen.getByRole('combobox', { name: worded('editor.viewAs.group') }), { target: { value: '2' } });
        await act(async () => {
            await Promise.resolve();
            await Promise.resolve();
        });

        const loading = [...editor.container.querySelectorAll('iframe')].at(-1);
        assert.equal(loading?.getAttribute('src'), signed, 'the newest frame loads the signed address');
    });
});
