/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */


import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, screen } from '@testing-library/preact';
import { drawn, open } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { editorData, editorWording } from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, type ViewAsPorts } from '../../test/editor-harness.tsx';
import { connectFrame } from '../../test/frame-channel.ts';

afterEach(cleanup);

async function panel(options: ViewAsPorts = {}) {
    const editor = drawEditor(editorData({
        previews: [{ storeId: 1, address: 'https://one.test/menu' }, { storeId: 2, address: 'https://two.test/menu' }],
    }), options);
    await editor.read(treeOf(storedTree([
        { id: 'plain', k: 'item', sub: 'none', link: { k: 'none' } },
        { id: 'panel', k: 'item', sub: 'mega', link: { k: 'none' }, kids: [] },
    ])));
    const channel = await connectFrame(editor.container);
    const tick = async (ms: number) => act(async () => editor.time.advance(ms));
    const store = () => fireEvent.change(screen.getByRole('combobox', { name: editorWording('editor.version.storeView') }),
        { target: { value: '2' } });
    return { ...channel, editor, tick, store };
}

it('opens the first panel on a bar without selecting a part or drilling into it on Phone', async () => {
    const { sent } = await panel();
    assert.deepEqual(sent[1], open('panel'));
    assert.ok(screen.queryByRole('tree'));
    const phone = document.querySelector('[data-mm-bp="phone"]');
    assert.ok(phone);
    fireEvent.click(phone);
    assert.deepEqual(sent.filter(message => message.type === 'open').at(-1), open(null));
});

it('withdraws the measurement on a store switch without publishing the old answer under the new store', async () => {
    const stores: number[] = [];
    const { tick, report, store, editor } = await panel({
        keeping: { keep: async () => ({ token: 'live' }) },
        onDrawn: answer => { if (answer) stores.push(answer.storeId); },
    });
    await tick(300);
    await report(drawn('live', 'shown'));
    await tick(700);
    store();
    assert.deepEqual(stores, [1]);
    const next = await connectFrame(editor.container);
    await next.report(drawn('live', 'shown'));
    assert.deepEqual(stores, [1, 2]);
});

it('loads only the requested visit on another store, leaving the shown page until signing completes', async () => {
    const signed: number[] = [];
    const { store, editor } = await panel({
        addressing: { addressOf: async ask => {
            signed.push(ask.storeId);
            return 'https://visit.test/group?store=' + ask.storeId;
        } },
    });
    fireEvent.change(screen.getByRole('combobox', { name: editorWording('editor.viewAs.group') }),
        { target: { value: '2' } });
    await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
    const first = await connectFrame(editor.container);
    store();
    assert.ok(first.frame.isConnected);
    assert.ok(!editor.container.querySelector('iframe[src="https://two.test/menu"]'));
    await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
    assert.deepEqual(signed, [1, 2]);
    assert.ok(editor.container.querySelector('iframe[src="https://visit.test/group?store=2"]'));
});

it('replays the token to the still visible store when a pending switch is cancelled', async () => {
    const { tick, report, store, frame, sent } = await panel({ keeping: { keep: async () => ({ token: 'live' }) } });
    await tick(300);
    await report(drawn('live', 'shown'));
    store();
    fireEvent.change(screen.getByRole('combobox', { name: editorWording('editor.version.storeView') }),
        { target: { value: '1' } });
    assert.ok(frame.isConnected);
    assert.deepEqual(sent.filter(message => message.type === 'show').map(message => message.token), ['live', 'live']);
});

it('recovers the requested store on the next valid edit after a failed visit', async () => {
    let keeps = 0;
    const { tick, report, store, editor } = await panel({ keeping: { keep: async () => ({ token: String(++keeps) }) } });
    await tick(300);
    await report(drawn('1', 'shown'));
    store();
    const next = await connectFrame(editor.container);
    await next.report(drawn('1', 'expired'));
    await next.report(drawn('2', 'expired'));
    const item = editor.container.querySelector('[data-part-id="plain"]');
    assert.ok(item);
    fireEvent.click(item);
    const input = editor.container.querySelector('input[id*="plain-t"]');
    assert.ok(input);
    fireEvent.input(input, { target: { value: 'New title' } });
    await tick(300);
    const resumed = await connectFrame(editor.container);
    assert.equal(new URL(resumed.frame.src).origin, 'https://two.test');
    assert.equal(new URL(resumed.frame.src).searchParams.get('draft'), '3');
});
