/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import {
    addBlockAsked, cancel, drawn, mode, open, partClicked, partsHidden, phone, show, submenuShown,
} from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { describedItem, describedKind, editorData, editorWording } from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, type ViewAsPorts } from '../../test/editor-harness.tsx';
import { connectFrame } from '../../test/frame-channel.ts';

afterEach(cleanup);
const select = (key: string, value: string) =>
    fireEvent.change(screen.getByRole('combobox', { name: editorWording(key) }), { target: { value } });
const button = (key: string) => fireEvent.click(screen.getByRole('button', { name: editorWording(key) }));
const settle = () => act(async () => { await setImmediate(); });
const click = (selector: string) => {
    const element = document.querySelector(selector);
    assert.ok(element, selector);
    fireEvent.click(element);
};
const sale = () => document.querySelector('[data-part-id="sale"]');
async function preview(ports: ViewAsPorts = {}) {
    const editor = drawEditor(editorData({
        previews: [{ storeId: 1, address: 'https://one.test/menu' }, { storeId: 2, address: 'https://two.test/menu' }],
        partKinds: [describedItem(), describedKind({ code: 'col', places: ['panel'], placeOfChildren: 'column' })],
    }), ports);
    await editor.read(treeOf(storedTree([
        { id: 'bags', k: 'item', t: { '*': 'Bags' }, sub: 'tabs', src: { k: 'cat', id: 8 }, link: { k: 'none' },
            kids: [{ id: 'column', k: 'col', w: 12, kids: [] }] },
        { id: 'sale', k: 'item', t: { '*': 'Sale' }, sub: 'none', link: { k: 'none' } },
    ])));
    const tick = async (ms: number) => {
        act(() => editor.time.advance(ms));
        await settle();
    };
    return { ...await connectFrame(editor.container), editor, tick };
}

it('announces an unsigned visit, leaves the previous frame visible and retries the requested group', async () => {
    const groups: number[] = [];
    const { editor, tick } = await preview({ addressing: { addressOf: async ({ groupId }) => {
        groups.push(groupId);
        if (groups.length === 2) throw new Error('Unavailable');
        return 'https://one.test/visit?group=' + groupId;
    } } });
    select('editor.viewAs.group', '2');
    await settle();
    const previous = await connectFrame(editor.container);
    await tick(500);
    select('editor.viewAs.group', '1');
    await settle();
    assert.ok(screen.queryByRole('alert')?.textContent?.includes('editor.preview.visitFailed'));
    assert.ok(previous.frame.isConnected && !previous.frame.hasAttribute('aria-hidden'));
    assert.equal(editor.container.querySelectorAll('iframe').length, 1);
    assert.ok(!screen.queryByText(editorWording('editor.preview.updating')));
    await previous.report(partsHidden(['sale']));
    assert.ok(!sale()?.hasAttribute('data-muted'));
    button('editor.preview.retry');
    await settle();
    assert.deepEqual(groups, [2, 1, 1]);
    const current = await connectFrame(editor.container);
    assert.equal(current.frame.src, 'https://one.test/visit?group=1');
    assert.ok(!screen.queryByText(editorWording('editor.preview.visitFailed')));
    button('editor.viewAs.reset');
    assert.equal([...editor.container.querySelectorAll('iframe')].at(-1)?.src, 'https://one.test/menu');
});

it('finishes the drawing under way when the draft changes, then shows what the visit misses of the newer one', async () => {
    let keeps = 0;
    const { sent, report, tick } = await preview({ keeping: { keep: async () => ({ token: String(++keeps) }) } });
    await tick(300);
    assert.deepEqual(sent.at(-1), show('1'));
    click('[data-part-id="bags"]');
    const title = document.querySelector('input[id$="bags-t"]');
    assert.ok(title);
    fireEvent.input(title, { target: { value: 'New' } });
    assert.equal(sent.filter(message => message.type === 'cancel').length, 0);
    assert.equal(keeps, 1);
    await report(partsHidden(['sale']));
    await report(drawn('1', 'shown'));
    button('editor.tabs.backToItems');
    assert.equal(sale()?.getAttribute('data-muted'), 'true');
    assert.deepEqual(sent.filter(message => message.type === 'show').at(-1), show('2'));
    await report(partsHidden([]));
    assert.equal(sale()?.getAttribute('data-muted'), 'true', 'the newer menu is not on the screen yet');
    await report(drawn('2', 'shown'));
    assert.ok(!sale()?.hasAttribute('data-muted'));
});

it('cancels a pending show on the previous ready frame when another store takes over', async () => {
    const { sent, tick, editor } = await preview({ keeping: { keep: async () => ({ token: 'current' }) } });
    await tick(300);
    select('editor.version.storeView', '2');
    const next = await connectFrame(editor.container);
    assert.deepEqual(sent.slice(-2), [show('current'), cancel()]);
    assert.deepEqual(next.sent.at(-1), show('current'));
});

it('keeps both origins in Try and rejects picks and block requests until Edit resumes', async () => {
    const shown = await preview({ keeping: { keep: async () => ({ token: 'current' }) } });
    await shown.tick(300);
    await shown.report(drawn('current', 'shown'));
    select('editor.version.storeView', '2');
    const next = await connectFrame(shown.editor.container);
    button('editor.preview.try');
    for (const channel of [shown, next]) {
        assert.deepEqual(channel.sent.filter(m => m.type === 'mode').at(-1), mode('try'));
        await channel.report(partClicked('sale'));
        await channel.report(addBlockAsked('column'));
        assert.ok(screen.queryByRole('tree'));
    }
    button('editor.preview.edit');
    await shown.report(partClicked('sale'));
    assert.ok(screen.queryByRole('heading', { name: 'Sale' }));
});

it('reopens the selected tab after closing Phone on desktop and leaves Try to the visitor', async () => {
    const { sent, report } = await preview();
    click('[data-mm-bp="phone"]');
    click('[data-part-id="column"]');
    await report(submenuShown('bags', 10));
    sent.length = 0;
    click('[data-mm-bp="l"]');
    await waitFor(() => assert.deepEqual(sent.slice(-2), [phone({ view: 'closed' }), open('bags', 10)]));
    button('editor.preview.try');
    sent.length = 0;
    click('[data-mm-bp="phone"]');
    click('[data-mm-bp="l"]');
    assert.ok(!sent.some(message => message.type === 'open' && message.partId !== null));
});

it('opens Add a block from the page on the stage while the next one loads', async () => {
    const shown = await preview({ keeping: { keep: async () => ({ token: 'current' }) } });
    await shown.tick(300);
    await shown.report(drawn('current', 'shown'));
    select('editor.version.storeView', '2');
    await connectFrame(shown.editor.container);
    await shown.report(addBlockAsked('column'));
    assert.ok(screen.queryByRole('heading', { name: editorWording('editor.addBlock.title') }));
});

it('keeps the place of the preview when the address of its first page could not be signed', async () => {
    const editor = drawEditor(editorData({
        previews: [{ storeId: 1, address: 'https://one.test/menu' }], may: { change: false, publish: false },
    }), { addressing: { addressOf: async () => { throw new Error('Unavailable'); } } });
    await editor.read(treeOf(storedTree([])));
    select('editor.viewAs.group', '2');
    await settle();
    assert.ok(screen.queryByText(editorWording('editor.preview.visitFailed')));
    assert.ok(!document.querySelector('.mega-menu-editor__stage')?.hasAttribute('hidden'));
});
