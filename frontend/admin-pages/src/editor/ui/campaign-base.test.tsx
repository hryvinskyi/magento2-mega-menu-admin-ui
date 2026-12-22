/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { KitProvider, type JsonClient } from '@hryvinskyi/admin-ui';
import {
    campaignVersion, editorData, editorDocument, editorPhrases, editorUrl, editorWording,
    loadAnswer, savedAnswer, staleDraftAnswer,
} from '../../test/editor-document-fixtures.ts';
import { testKit } from '../../test/editor-harness.tsx';
import { fakeTime } from '../../test/fake-time.ts';
import { pageEditorClient } from '../adapters/editor-client.ts';
import { parseEditorDocument } from '../adapters/editor-document.ts';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import { EditorIsland } from './EditorIsland.tsx';

afterEach(cleanup);
const settle = () => act(async () => { await setImmediate(); });
const click = (key: string) => fireEvent.click(screen.getByRole('button', { name: editorWording(key) }));
const sale = { ...campaignVersion(), revision: 5 };
const edited = { v: 1, kids: [{ id: 'i_bags', k: 'item', t: { '*': 'Packs' }, link: { k: 'none' }, sub: 'none' }] };
const initial = { v: 1, kids: edited.kids.map(part => ({ ...part, t: { '*': 'Bags' } })) };

async function open(data: object, loads: unknown[], post: JsonClient['post']) {
    const page = parseEditorDocument(editorDocument(data, editorPhrases()));
    const client = pageEditorClient({ get: async () => loads.shift(), post }, editorUrl);
    const time = fakeTime();
    render(<KitProvider kit={testKit()}>
        <EditorIsland document={page} loading={client} saving={client} counting={client} publishing={client} asking={client}
            campaigns={client} searching={{ find: async () => ({ things: [], more: false }) }}
            frames={{ read: () => 'drawn' }} clock={time.clock} timers={time.timers} logger={{ error: assert.fail }} />
    </KitProvider>);
    await settle();
    fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));
    rename('Packs');
    return time;
}

function rename(value: string) {
    const title = document.getElementById('mega-menu-part-i_bags-t');
    assert.ok(title instanceof HTMLInputElement);
    fireEvent.input(title, { target: { value } });
}

async function create() {
    fireEvent.change(screen.getByRole('combobox', { name: editorWording('editor.version.label') }), { target: { value: 'new' } });
    fireEvent.input(screen.getByLabelText(editorWording('editor.campaign.name')), { target: { value: 'Launch' } });
    click('editor.campaign.create');
    await settle();
}

it('creates the first campaign with the tree and key reloaded together after the unpublished draft autosaves', async () => {
    const writes: unknown[] = [];
    const time = await open(editorData({ live: null }), [
        { ...loadAnswer(4, initial), baseKey: 'before' },
        { ...loadAnswer(5, edited), baseKey: 'saved' },
        { ...loadAnswer(5, edited), version: sale, baseKey: 'saved' },
    ], async (url, body) => {
        if (url === editorUrl('save')) return savedAnswer(5);
        writes.push([url, body]);
        return { version: sale };
    });
    time.advance(SAVE_AFTER_MS);
    await settle();
    await create();
    assert.deepEqual(writes, [[editorUrl('saveCampaign'), {
        name: 'Launch', tree: JSON.stringify(edited), baseKey: 'saved',
    }]]);
});

const regular = { tree: JSON.stringify(initial), linked: [] };
for (const [reason, newer] of Object.entries({
    'another draft save': { ...loadAnswer(6, initial), baseKey: 'another-draft' },
    'a concurrent publication': { ...loadAnswer(5, edited), comparisonBase: regular, baseKey: 'another-regular' },
})) {
    it('requires a reload when the draft comparison reveals ' + reason, async () => {
        const time = await open(editorData({ live: null }), [loadAnswer(4, initial), newer], async () => savedAnswer(5));
        time.advance(SAVE_AFTER_MS);
        await settle();
        assert.ok(screen.queryByText(editorWording('editor.save.stale')), 'the new base needs a reload');
        assert.ok(screen.getByDisplayValue('Packs'));
        assert.ok(screen.getByRole('button', { name: editorWording('editor.save.reload') }));
    });
}

it('offers reload when creation conflicts with a regular publication after the comparison', async () => {
    const writes: unknown[] = [];
    const time = await open(editorData(), [
        { ...loadAnswer(4, initial), comparisonBase: regular },
        { ...loadAnswer(5, edited), comparisonBase: regular },
    ], async (url, body) => {
        if (url === editorUrl('save')) return savedAnswer(5);
        writes.push(body);
        return staleDraftAnswer();
    });
    time.advance(SAVE_AFTER_MS);
    await settle();
    await create();
    assert.ok(screen.queryByText(editorWording('editor.save.stale')), 'creation reports a stale menu');
    assert.ok(screen.getByRole('button', { name: editorWording('editor.save.reload') }));
    assert.deepEqual(writes, [{ name: 'Launch', tree: JSON.stringify(edited), baseKey: 'regular-six' }]);
});

it('keeps the original base through a concurrent publication and uses the returned campaign revision', async () => {
    const writes: unknown[] = [];
    await open(editorData({ version: campaignVersion() }), [
        { ...loadAnswer(2, initial), version: campaignVersion(), baseKey: 'opened' },
        { ...loadAnswer(5, edited), version: sale, baseKey: 'published-later' },
    ], async (url, body) => {
        writes.push([url, body]);
        return writes.length === 1 ? { version: sale } : staleDraftAnswer();
    });
    click('editor.save.campaign');
    await settle();
    rename('Travel');
    click('editor.save.campaign');
    await settle();
    assert.partialDeepStrictEqual(writes[1], [editorUrl('saveCampaign'), {
        version: 40, revision: 5, baseKey: 'opened', preserveSchedule: true,
    }]);
    assert.ok(screen.getByText(editorWording('editor.save.stale')));
    assert.ok(screen.getByDisplayValue('Travel'));
});
