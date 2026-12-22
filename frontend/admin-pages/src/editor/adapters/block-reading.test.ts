/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { isContractError, READ_DEADLINE_MS } from '@hryvinskyi/admin-ui';
import { editorData, editorDocument, editorPhrases, editorUrl } from '../../test/editor-document-fixtures.ts';
import { scriptedClient } from '../../test/scripted-client.ts';
import { parseEditorDocument } from './editor-document.ts';

const signal = new AbortController().signal;
const url = parseEditorDocument(editorDocument(editorData(), editorPhrases())).url;

it('posts the product choices to the menu address and keeps source order, distinguishing refusal from no matches', async () => {
    const { pageBlockReading } = await import('./block-reading.ts');
    const script = scriptedClient();
    const reader = pageBlockReading(script.client, url);
    const query = { source: 'best', categoryId: null, storeId: 4, count: 2 };
    const answer = reader.products(query, signal);
    assert.deepEqual(script.requests[0], { method: 'post', url: editorUrl('rightNow'), body: query, timeoutMs: READ_DEADLINE_MS });
    script.answer({ products: [{ name: 'Tote' }, { name: 'Bag' }], refusal: null });
    assert.deepEqual(await answer, ['Tote', 'Bag']);
    const refused = reader.products(query, signal);
    script.answer({ products: [], refusal: 'unknownSource' });
    await assert.rejects(refused);
});

it('gets filter values with all three parameters and rejects a nonnumeric count', async () => {
    const { pageBlockReading } = await import('./block-reading.ts');
    const script = scriptedClient();
    const reader = pageBlockReading(script.client, (key) => url(key) + '?view=1');
    const answer = reader.values({ storeId: 2, categoryId: 15, attribute: 'colour' }, signal);
    assert.equal(script.requests[0]?.method, 'get');
    assert.equal(script.requests[0]?.url, editorUrl('filterValues') + '?view=1&storeId=2&categoryId=15&attribute=colour');
    script.answer({ values: [{ label: 'Black', count: '2' }] });
    await assert.rejects(answer, (error: unknown) => isContractError(error) && error.path === '$["values"][0]["count"]');
});
