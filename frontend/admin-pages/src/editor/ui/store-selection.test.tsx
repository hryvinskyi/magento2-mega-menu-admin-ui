/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import {
    campaignVersion, draftVersion, EDITOR_URLS, editorData, editorWording, storedBar,
} from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor } from '../../test/editor-harness.tsx';

afterEach(cleanup);

const previews = [1, 2].map(storeId => ({ storeId, address: `https://shop.test/preview?store=${storeId}` }));
const choice = () => screen.getByRole<HTMLSelectElement>('combobox', { name: editorWording('editor.version.storeView') });
const versions = () => screen.getByRole('link', { name: editorWording('editor.header.versions') }).getAttribute('href');

it('opens the requested campaign with the selected store preview and a matching Versions link', async () => {
    const editor = drawEditor(editorData({
        selectedStore: 2, previews, version: campaignVersion(), versions: [draftVersion(), campaignVersion()],
    }), {
        keeping: { keep: async () => ({ token: 'campaign' }) },
        addressing: { addressOf: async visit => `https://shop.test/preview?store=${visit.storeId}` },
    });
    await editor.read(treeOf(storedBar()));
    act(() => editor.time.advance(300));

    assert.deepEqual(editor.readVersions, [40]);
    assert.equal(choice().value, '2');
    await waitFor(() => assert.equal(editor.container.querySelector('iframe')?.getAttribute('src'),
        'https://shop.test/preview?store=2&draft=campaign'));
    assert.equal(versions(), EDITOR_URLS.versions + '?store=2');
});

it('uses the newly chosen store for Versions after switching back to the first store', async () => {
    const editor = drawEditor(editorData({ selectedStore: 2, previews }));
    await editor.read(treeOf(storedBar()));
    fireEvent.change(choice(), { target: { value: '1' } });

    assert.equal(versions(), EDITOR_URLS.versions + '?store=1');
});
