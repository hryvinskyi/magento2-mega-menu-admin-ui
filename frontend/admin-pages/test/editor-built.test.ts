/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The built editor page, run as the page runs it (see `built-page.ts`): its output started on the printed island
 * root with the document the server prints, the built kit drawing the module's tabs, and the island reading the
 * menu's draft and what a display rule may say from the addresses its document gives.
 *
 * Only the built file shows that the page's one UI library and one kit are the ones the island uses: a second copy
 * would leave its components without the kit's provider and nothing would draw.
 */
import assert from 'node:assert/strict';
import { it, mock } from 'node:test';
import { fireEvent, waitFor } from '@testing-library/preact';
import {
    campaignVersion,
    draftVersion,
    editorData,
    editorDocument,
    editorPhrases,
    editorUrl,
    loadAnswer,
} from '../src/test/editor-document-fixtures.ts';
import { vocabularyAnswer } from '../src/test/rule-fixtures.ts';
import { builtPage } from './built-page.ts';

const ISLAND = 'mega-menu-editor';
const OUTPUT = 'editor.js';

/** The page's part of the document, with each phrase worded as its own key. */
const pageDocument = (): Record<string, unknown> =>
    editorDocument(editorData({ selectedStore: 2, versions: [draftVersion(), campaignVersion()] }),
        Object.fromEntries(Object.keys(editorPhrases()).map((key) => [key, key])));

const page = builtPage({ island: ISLAND, output: OUTPUT });

it('the built editor opens the draft under the kit’s tabs and keeps store and version choices on reload', async () => {
    window.history.replaceState(null, '', '/editor?id=7&store=2&version=31');
    const errors = mock.method(console, 'error', () => undefined);
    const asked: string[] = [];
    Reflect.set(window, 'fetch', (url: string): Promise<Response> => {
        asked.push(url);
        const answer = url.startsWith(editorUrl('ruleVocabulary'))
            ? vocabularyAnswer()
            : url.startsWith(editorUrl('catalogue')) ? { categories: [], pages: [] }
            : new URL(url).searchParams.get('version') === '40' ? { ...loadAnswer(2), version: campaignVersion() }
            : loadAnswer();

        return Promise.resolve(new Response(JSON.stringify(answer), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    });
    const root = page.place(pageDocument());

    await import(page.entry());

    await waitFor(() => assert.ok(root.querySelector('nav.hui-modnav a[aria-current="page"]')));
    assert.equal(root.querySelector(`[data-role="${ISLAND}-loading"]`), null, 'the printed loading line is gone');
    assert.equal(root.querySelector('nav.hui-modnav a[aria-current="page"]')?.textContent, 'Menus');
    await waitFor(() => assert.ok(root.querySelector('.mega-menu-editor__tree')));
    assert.ok(asked.some((url) => url.startsWith(editorUrl('load'))), asked.join(' '));
    assert.ok(asked.some((url) => url.startsWith(editorUrl('ruleVocabulary'))), asked.join(' '));
    assert.ok(asked.some((url) => url.startsWith(editorUrl('catalogue'))), asked.join(' '));
    const store = root.querySelector('#mega-menu-editor-store-view');
    const version = root.querySelector('#mega-menu-editor-version');
    assert.ok(store instanceof HTMLSelectElement && version instanceof HTMLSelectElement);
    assert.equal(store.value, '2');
    fireEvent.change(store, { target: { value: '1' } });
    fireEvent.change(version, { target: { value: '40' } });
    await waitFor(() => assert.ok(asked.some(url => url.startsWith(editorUrl('load')) &&
        new URL(url).searchParams.get('version') === '40')));
    await waitFor(() => assert.equal(window.location.search, '?id=7&store=1&version=40'));
    assert.deepEqual(errors.mock.calls.map((call) => call.arguments.map(String).join(' ')), []);
    errors.mock.restore();
});
