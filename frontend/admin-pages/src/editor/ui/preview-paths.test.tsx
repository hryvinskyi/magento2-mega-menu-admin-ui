/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { drawn, open, partClicked, readToThePreview, show } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { campaignVersion, editorData, storedBar } from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor } from '../../test/editor-harness.tsx';
import { connectFrame } from '../../test/frame-channel.ts';

afterEach(cleanup);
const previews = [{ storeId: 1, address: 'https://one.test/menu' }];
const screenAt = (name: string) => {
    const button = document.querySelector('[data-mm-bp="' + name + '"]');
    assert.ok(button);
    fireEvent.click(button);
};

it('restores the innermost dropdown holding a picked link when returning to the bar', async () => {
    const editor = drawEditor(editorData({ previews }));
    const item = { k: 'item', link: { k: 'none' }, sub: 'drop' };
    await editor.read(treeOf(storedTree([{ ...item, id: 'outer', kids: [
        { ...item, id: 'inner', kids: [{ ...item, id: 'link', sub: 'none' }] },
    ] }])));
    const { sent, report } = await connectFrame(editor.container);
    screenAt('phone');
    await report(partClicked('link'));
    sent.length = 0;
    screenAt('l');
    await waitFor(() => assert.deepEqual(sent.at(-1), open('inner')));
});

it('requests the editable campaign copy without first loading the regular draft', async () => {
    const version = { ...campaignVersion(), startsAt: null, endsAt: null };
    const editor = drawEditor(editorData({ previews, version, versions: [version] }), {
        keeping: { keep: async () => ({ token: 'editable' }) },
    });
    await editor.read(treeOf(storedBar()));
    assert.ok(screen.queryByRole('tree'));
    assert.equal(editor.container.querySelectorAll('iframe').length, 0);
    act(() => editor.time.advance(300));
    await waitFor(() => assert.ok(editor.container.querySelector('iframe')));
    const { frame, report } = await connectFrame(editor.container);
    assert.equal(new URL(frame.src).searchParams.get('draft'), 'editable');
    assert.ok(frame.hasAttribute('aria-hidden'));
    await report(drawn('editable', 'shown'));
    assert.ok(!frame.hasAttribute('aria-hidden'));
});

it('cancels the ready frame’s show before replacing a copy reported expired by the page', async () => {
    const events: string[] = [];
    const editor = drawEditor(editorData({ previews }), {
        keeping: { keep: async (_, replacing) => {
            events.push('keep');
            return { token: replacing ? 'second' : 'first' };
        } },
    });
    await editor.read(treeOf(storedBar()));
    const channel = await connectFrame(editor.container);
    const target = channel.frame.contentWindow;
    assert.ok(target);
    const send = target.postMessage.bind(target);
    target.postMessage = (data: unknown) => {
        if (readToThePreview(data)?.type === 'cancel') events.push('cancel');
        send(data, 'https://one.test');
    };
    act(() => editor.time.advance(300));
    await waitFor(() => assert.deepEqual(channel.sent.at(-1), show('first')));
    await channel.report(drawn('first', 'expired'));
    assert.deepEqual(events, ['keep', 'cancel', 'keep']);
});

it('says of a campaign whose first draft the engine will not read where its fault is, and nothing of the storefront', async () => {
    const version = { ...campaignVersion(), startsAt: null, endsAt: null };
    const editor = drawEditor(editorData({ previews, version, versions: [version] }), {
        keeping: { keep: async () => ({ path: 'kids[0].t' }) },
    });
    await editor.read(treeOf(storedBar()));
    await waitFor(() => assert.ok(screen.queryByText(/editor\.preview\.invalid/)));
    assert.equal(editor.container.querySelectorAll('iframe').length, 0);
    assert.ok(!screen.queryByText(/editor\.preview\.refused/));
});
