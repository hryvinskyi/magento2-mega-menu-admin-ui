/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The built editor page, run as the page runs it (see `built-page.ts`): its output started on the printed island
 * root with the document the server prints, the built kit drawing the module's tabs, and the island reading the
 * menu's draft from the address its document gives.
 *
 * Only the built file shows that the page's one UI library and one kit are the ones the island uses: a second copy
 * would leave its components without the kit's provider and nothing would draw.
 */
import assert from 'node:assert/strict';
import { it, mock } from 'node:test';
import { waitFor } from '@testing-library/preact';
import {
    editorData,
    editorDocument,
    editorPhrases,
    editorUrl,
    loadAnswer,
} from '../src/test/editor-document-fixtures.ts';
import { builtPage } from './built-page.ts';

const ISLAND = 'mega-menu-editor';
const OUTPUT = 'editor.js';

/** The page's part of the document, with each phrase worded as its own key. */
const pageDocument = (): Record<string, unknown> =>
    editorDocument(editorData(), Object.fromEntries(Object.keys(editorPhrases()).map((key) => [key, key])));

const page = builtPage({ island: ISLAND, output: OUTPUT });

it('the built entry starts the editor on the printed root, under the kit’s tabs, and reads the menu’s draft', async () => {
    const errors = mock.method(console, 'error', () => undefined);
    const asked: string[] = [];
    Reflect.set(window, 'fetch', (url: string): Promise<Response> => {
        asked.push(url);

        return Promise.resolve(new Response(JSON.stringify(loadAnswer()), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    });
    const root = page.place(pageDocument());

    await import(page.entry());

    await waitFor(() => assert.ok(root.querySelector('nav.hui-modnav a[aria-current="page"]')));
    assert.equal(root.querySelector(`[data-role="${ISLAND}-loading"]`), null, 'the printed loading line is gone');
    assert.equal(root.querySelector('nav.hui-modnav a[aria-current="page"]')?.textContent, 'Menus');
    await waitFor(() => assert.ok(root.querySelector('.mega-menu-editor__tree')));
    assert.ok(asked.some((url) => url.startsWith(editorUrl('load'))), asked.join(' '));
    assert.deepEqual(errors.mock.calls.map((call) => call.arguments.map(String).join(' ')), []);
    errors.mock.restore();
});
