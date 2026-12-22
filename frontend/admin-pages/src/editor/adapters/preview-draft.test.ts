/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */


import assert from 'node:assert/strict';
import { it } from 'node:test';
import { createPageClient, isContractError } from '@hryvinskyi/admin-ui';
import { editorData, editorDocument, editorPhrases, editorUrl, storedBar } from '../../test/editor-document-fixtures.ts';
import { drafted } from '../../test/preview-fixtures.ts';
import { parseEditorDocument } from './editor-document.ts';
import { pageEditorClient } from './editor-client.ts';

function gateway(status: number, reply: unknown) {
    const calls: { url: string; body: string }[] = [];
    const client = createPageClient({
        formKey: 'fixture', baseUrl: 'https://admin.test/admin/',
        fetch: async (url, init) => {
            calls.push({ url, body: String(init.body) });
            return { status, redirected: false, text: async () => JSON.stringify(reply) };
        },
    });
    const page = parseEditorDocument(editorDocument(editorData(), editorPhrases()));
    return { client: pageEditorClient(client, page.url), calls };
}

it('posts the printed tree, design, placement and previous token to the menu preview endpoint', async () => {
    const { client, calls } = gateway(200, { token: 'next' });
    const draft = drafted();
    assert.deepEqual(await client.keep(draft, 'previous', new AbortController().signal), { token: 'next' });
    assert.ok(calls[0] && calls[0].url.startsWith(editorUrl('previewDraft')));
    assert.deepEqual(JSON.parse(calls[0].body), {
        tree: JSON.stringify(storedBar()), design: draft.design, placement: draft.placement, replacing: 'previous',
    });
});

it('preserves the path on a 422 and omits replacing on the first post', async () => {
    const { client, calls } = gateway(422, { refused: 'invalid_tree', path: 'kids[0]' });
    assert.deepEqual(await client.keep(drafted(), null, new AbortController().signal), { path: 'kids[0]' });
    assert.ok(!('replacing' in JSON.parse(calls[0]?.body ?? '')));
});

it('rejects an unreadable token before it reaches the frame', async () => {
    const { client } = gateway(200, { token: '' });
    await assert.rejects(client.keep(drafted(), null, new AbortController().signal), isContractError);
});
