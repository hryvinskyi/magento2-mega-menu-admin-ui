/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */


import assert from 'node:assert/strict';
import { it } from 'node:test';
import { createPageClient, record, isContractError } from '@hryvinskyi/admin-ui';
import { editorData, editorDocument, editorPhrases, lumaFamily } from '../../test/editor-document-fixtures.ts';
import { parseEditorDocument } from './editor-document.ts';

const signal = new AbortController().signal;
const page = (data = editorData()) => parseEditorDocument(editorDocument(data, editorPhrases()));
async function gateway(findings: unknown, stores: unknown, expired = false) {
    const { pageChecks } = await import('./checks.ts');
    const requests: string[] = [];
    const client = createPageClient({
        formKey: 'fixture', baseUrl: 'https://admin.test/',
        fetch: async (url, init) => {
            const address = new URL(url);
            requests.push([init.method, address.pathname, address.searchParams.get('id'),
                address.searchParams.get('draft'), init.body].join(' '));
            const reply = address.pathname === '/read-bar' ? { stores } : { findings };
            return { status: expired ? 410 : 200, redirected: false,
                text: async () => JSON.stringify(expired ? { refused: 'expired_draft' } : reply) };
        },
    });
    return { requests, reader: pageChecks(client, page().url, 7) };
}

it('reads both reports by menu and opaque draft with no body and recognises expiry', async () => {
    const { reader, requests } = await gateway([], [], true);
    assert.equal(await reader.read('one+two', signal), 'expired');
    assert.deepEqual(requests.sort(), ['GET /read-bar 7 one+two ', 'GET /read-checks 7 one+two ']);
});

it('reads an address that is not typed to its end, which nothing was ever asked about', async () => {
    const facts = { url: 'https://', outcome: 'unfinished' };
    const { reader } = await gateway([{ code: 'outside_address', tone: 'error', partId: 'bags', storeId: null, facts }], []);
    const report = await reader.read('sample', signal);
    assert.ok(report !== 'expired');
    assert.deepEqual(report.findings[0]?.facts, facts);
});

it('distinguishes a measured zero links from an unmeasured panel', async () => {
    const { reader } = await gateway([{ links: 0 }, {}].map(extra => ({
        code: 'picture_weight', tone: 'ok', partId: 'bags', storeId: null, facts: { kb: 1, pictures: 1, per: 'panel', ...extra },
    })), []);
    const report = await reader.read('sample', signal);
    assert.ok(report !== 'expired');
    assert.deepEqual(report.findings.map(row => row.facts.links), [0, undefined]);
});

it('refuses a negative link count', async () => {
    const { reader } = await gateway([{ code: 'picture_weight', tone: 'warn', partId: 'bags',
        storeId: null, facts: { kb: 320, pictures: 2, per: 'panel', links: -1 } }], []);
    await assert.rejects(reader.read('sample', signal), isContractError);
});

it('reads what a weight is counted for, which a panel without pictures does not say', async () => {
    const weight = (facts: Readonly<Record<string, unknown>>) => ({
        code: 'picture_weight', tone: 'ok', partId: null, storeId: null, facts,
    });
    const { reader } = await gateway([weight({ kb: 90, pictures: 8, per: 'tab' }), weight({ kb: 0, pictures: 0 })], []);
    const report = await reader.read('sample', signal);
    assert.ok(report !== 'expired');
    assert.deepEqual(report.findings.map(row => row.facts.per), ['tab', undefined]);

    const unread = await gateway([weight({ kb: 90, pictures: 8 })], []);
    await assert.rejects(unread.reader.read('sample', signal), isContractError);
});

it('rejects a corrupt fact instead of counting an unreadable warning', async () => {
    const { reader } = await gateway([{ code: 'untranslated_titles', tone: 'warn', partId: null,
        storeId: 2, facts: { titles: 'many' } }], []);
    await assert.rejects(reader.read('sample', signal), isContractError);
});

it('refuses an unknown exclusion reason instead of treating it as a hidden category', async () => {
    const { reader } = await gateway([], [{ storeId: 1, groups: [
        { group: 0, leftOut: [{ part: 'a', reason: 'unknown' }] },
    ] }]);
    await assert.rejects(reader.read('sample', signal), isContractError);
});

it('rejects non-numeric font metrics in the printed document', () => {
    const family = lumaFamily();
    const barType = { ...record(family['barType'], 'barType'), size: 'big' };
    assert.throws(() => page(editorData({ families: [{ ...family, barType }] })), isContractError);
});

it('falls back to declared metrics and flags a missing font', async () => {
    const { canvasMeasure } = await import('../../shared/adapters/canvas-measure.ts');
    const family = page().data.families[0];
    assert.ok(family?.barType);
    const type = { ...family.barType, fontUrl: 'https://shop.test/absent.woff2' };
    const held = await canvasMeasure(document, [type], signal);
    assert.ok(held.missing.has(type));
    assert.ok(held.measure(type, 'Title', 14, 600) > held.measure(type, 'T', 14, 600));
});
