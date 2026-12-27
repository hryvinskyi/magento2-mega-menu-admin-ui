/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { KitProvider } from '@hryvinskyi/admin-ui';
import { drawn, mode, show } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { windowMessages } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import {
    campaignVersion, draftVersion, editorData, editorDocument, editorPhrases, editorUrl, editorWording, loadAnswer,
} from '../../test/editor-document-fixtures.ts';
import { testKit } from '../../test/editor-harness.tsx';
import { fakeTime } from '../../test/fake-time.ts';
import { connectFrame } from '../../test/frame-channel.ts';
import { pageEditorClient } from '../adapters/editor-client.ts';
import { parseEditorDocument } from '../adapters/editor-document.ts';
import { EditorIsland } from './EditorIsland.tsx';

afterEach(cleanup);
const settle = () => act(async () => { await setImmediate(); });
const select = (key: string, value: string) =>
    fireEvent.change(screen.getByRole('combobox', { name: editorWording(key) }), { target: { value } });
const campaign = { ...campaignVersion(), startsAt: null, endsAt: null };
const loaded = { ...loadAnswer(2), version: campaign, previewToken: 'sale' };

async function view(...answers: unknown[]) {
    const page = parseEditorDocument(editorDocument(editorData({
        version: campaign, versions: [draftVersion(), campaign], may: { change: false, publish: false },
        previews: [{ storeId: 1, address: 'https://one.test/menu' }, { storeId: 2, address: 'https://two.test/menu' }],
    }), editorPhrases()));
    const reads: (string | null)[] = [];
    let writes = 0;
    const client = pageEditorClient({
        get: async url => {
            reads.push(new URL(url).searchParams.get('version'));
            const next = answers.shift();
            if (next instanceof Error) throw next;
            return next;
        },
        post: async () => { writes++; return {}; },
    }, editorUrl);
    const time = fakeTime();
    const { container } = render(<KitProvider kit={testKit()}>
        <EditorIsland document={page} loading={client} saving={client} counting={client} publishing={client} asking={client}
            keeping={client} messages={windowMessages(window)} searching={{ find: async () => ({ things: [], more: false }) }}
            addressing={{ addressOf: async ask => 'https://visit.test/menu?group=' + ask.groupId }}
            frames={{ read: () => 'drawn' }} clock={time.clock} timers={time.timers} logger={{ error: () => undefined }} />
    </KitProvider>);
    await settle();
    return { container, reads, writes: () => writes, tick: () => act(() => time.advance(2000)) };
}

it('keeps a read-only campaign covered until drawn and reuses its renewed copy across stores and visits', async () => {
    const editor = await view(loaded, { ...loaded, previewToken: 'fresh' });
    const first = await connectFrame(editor.container);
    assert.equal(new URL(first.frame.src).searchParams.get('draft'), 'sale');
    assert.equal(first.frame.getAttribute('aria-hidden'), 'true');
    fireEvent.click(screen.getByRole('button', { name: editorWording('editor.preview.try') }));
    await first.report(drawn('sale', 'expired'));
    await settle();
    assert.deepEqual(editor.reads, ['40', '40']);
    assert.deepEqual(first.sent.at(-1), show('fresh'));
    await first.report(drawn('sale', 'shown'));
    assert.equal(first.frame.getAttribute('aria-hidden'), 'true');
    await first.report(drawn('fresh', 'shown'));
    assert.ok(!first.frame.hasAttribute('aria-hidden'));
    select('editor.version.storeView', '2');
    const second = await connectFrame(editor.container);
    assert.equal(new URL(second.frame.src).searchParams.get('draft'), 'fresh');
    assert.deepEqual(second.sent[0], mode('try'));
    await second.report(drawn('fresh', 'shown'));
    select('editor.viewAs.group', '2');
    await settle();
    const visit = await connectFrame(editor.container);
    assert.equal(new URL(visit.frame.src).searchParams.get('draft'), 'fresh');
    await visit.report(drawn('fresh', 'shown'));
    editor.tick();
    assert.equal(editor.writes(), 0);
});

it('keeps the explicit visit and mode when switching versions without carrying the campaign copy into the draft', async () => {
    const editor = await view(loaded, loadAnswer());
    select('editor.viewAs.group', '2');
    await settle();
    fireEvent.click(screen.getByRole('button', { name: editorWording('editor.preview.try') }));
    select('editor.version.label', '31');
    await settle();
    const next = await connectFrame(editor.container);
    assert.equal(next.frame.src, 'https://visit.test/menu?group=2');
    assert.deepEqual(next.sent[0], mode('try'));
    assert.deepEqual(editor.reads, ['40', '31']);
});

it('refuses a campaign without a preview copy before requesting any regular draft frame', async () => {
    const editor = await view({ ...loaded, previewToken: null });
    assert.equal(editor.container.querySelectorAll('iframe').length, 0);
    assert.ok(screen.queryByText(editorWording('editor.preview.campaignFailed')));
});

it('stops after the replacement campaign expires without exposing the saved fallback', async () => {
    const editor = await view(loaded, { ...loaded, previewToken: 'fresh' });
    const { report } = await connectFrame(editor.container);
    await report(drawn('sale', 'expired'));
    await settle();
    await report(drawn('fresh', 'expired'));
    await settle();
    assert.deepEqual(editor.reads, ['40', '40']);
    assert.ok(screen.queryByText(editorWording('editor.preview.campaignFailed')));
    assert.equal(editor.container.querySelectorAll('iframe:not([aria-hidden])').length, 0);
});

it('shows a refusal if a campaign disappears during renewal', async () => {
    const editor = await view(loaded, new Error('Removed'));
    const { report } = await connectFrame(editor.container);
    await report(drawn('sale', 'expired'));
    await settle();
    assert.ok(screen.queryByText(editorWording('editor.preview.campaignFailed')));
    assert.equal(editor.container.querySelectorAll('iframe:not([aria-hidden])').length, 0);
});
