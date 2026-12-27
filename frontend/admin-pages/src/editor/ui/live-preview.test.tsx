/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */


import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, screen } from '@testing-library/preact';
import {
    addBlockAsked, drawn, mode, open, outline, phone, show,
} from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { describedItem, describedKind, editorData, editorWording, storedBar } from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, testPage, type ViewAsPorts } from '../../test/editor-harness.tsx';
import { connectFrame } from '../../test/frame-channel.ts';
import type { DraftContent } from '../application/ports.ts';

afterEach(cleanup);

const { t } = testPage().translator;
const previews = [
    { storeId: 1, address: 'https://shop.test/preview?store=1' },
    { storeId: 2, address: 'https://second.test/preview?store=2' },
];
const store = () => fireEvent.change(screen.getByRole('combobox', { name: editorWording('editor.version.storeView') }),
    { target: { value: '2' } });
const pick = () => fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));
const type = (value: string) => {
    const input = document.querySelector('input[id*="i_bags-t"]');
    assert.ok(input, 'the selected title is editable');
    fireEvent.input(input, { target: { value } });
};

async function live(ports: ViewAsPorts = {}, change = true) {
    const requests: { content: DraftContent; replacing: string | null; signal: AbortSignal;
        finish: (answer: { token: string } | { path: string }) => void }[] = [];
    const editor = drawEditor(editorData({ previews, may: { change, publish: false } }), {
        keeping: { keep: (content, replacing, signal) =>
            new Promise((finish) => requests.push({ content, replacing, signal, finish })) },
        ...ports,
    });
    await editor.read(treeOf(storedBar()));
    const channel = await connectFrame(editor.container);
    const tick = (ms: number) => act(() => editor.time.advance(ms));
    const finish = async (index: number, answer: { token: string } | { path: string }) => {
        const request = requests[index];
        assert.ok(request, 'the current draft is posted');
        await act(async () => request.finish(answer));
    };
    return { ...channel, editor, tick, requests, finish };
}

const opened = async (ports: ViewAsPorts = {}) => {
    const editor = await live(ports);
    await editor.finish(0, { token: 'opened' });
    await editor.report(drawn('opened', 'shown'));
    pick();
    return editor;
};

it('draws an edit at once, holds the ones made meanwhile, and then draws the newest of them even before autosave', async () => {
    const { editor, requests, finish, report, sent, frame } = await opened();
    type('First');
    assert.equal(requests.length, 2, 'no time passes before the edit is sent');
    type('Second');
    type('Last');
    assert.equal(requests.length, 2);
    assert.equal(requests[1]?.signal.aborted, false, 'what is being drawn is let through');
    await finish(1, { token: 'first' });
    assert.equal(requests.length, 2, 'the storefront is still drawing it');
    await report(drawn('first', 'shown'));
    assert.equal(requests.length, 3);
    assert.match(JSON.stringify(requests[2]?.content.tree.parts[0]?.values), /Last/);
    assert.equal(requests[2]?.replacing, 'first');
    await finish(2, { token: 'last' });
    await report(drawn('last', 'shown'));
    assert.deepEqual(sent.filter(m => m.type === 'show'), [show('opened'), show('first'), show('last')]);
    assert.equal(requests.length, 3);
    assert.ok(frame.isConnected && editor.saves.length === 0);
});

it('goes on with the newest edit when the one before it could not be drawn', async () => {
    const { requests, finish } = await opened();
    type('Incomplete');
    type('Complete');
    await finish(1, { path: 'kids[0].t' });
    assert.match(JSON.stringify(requests[2]?.content.tree.parts[0]?.values), /Complete/);
    assert.ok(screen.queryByText(/editor\.preview\.invalid/) === null, 'nothing is said of a draft that a newer one replaced');
});

it('says the preview is being updated only once a single drawing takes longer than a second', async () => {
    const { tick, finish, report } = await opened();
    const says = () => screen.queryByText(t('editor.preview.updating')) !== null;
    type('First');
    tick(600);
    type('Second');
    tick(399);
    await finish(1, { token: 'first' });
    await report(drawn('first', 'shown'));
    tick(999);
    assert.ok(!says(), 'two quick drawings in a row are no slow one');
    tick(1);
    assert.ok(says());
    await finish(2, { token: 'second' });
    await report(drawn('second', 'shown'));
    assert.ok(!says());
});

it('publishes no drawing of an older draft while a newer edit waits to be drawn', async () => {
    const published: (string | null)[] = [];
    const { tick, finish, report } = await opened({ onDrawn: answer => published.push(answer?.token ?? null) });
    type('First');
    type('Last');
    tick(1000);
    await finish(1, { token: 'first' });
    await report(drawn('first', 'shown'));
    await finish(2, { token: 'last' });
    await report(drawn('last', 'shown'));
    assert.ok(!published.includes('first'));
    assert.equal(published.at(-1), 'last');
});

it('publishes only the newest shown token after the quiet second and withdraws it on edit', async () => {
    const published: (string | null)[] = [];
    let measured = 0;
    const { tick, finish, report } = await live({ onDrawn: answer => {
        published.push(answer?.token ?? null);
        measured = answer?.barRoom?.width ?? 0;
    } });
    tick(300);
    await finish(0, { token: 'first' });
    await report(drawn('first', 'shown', { viewport: 768, width: 660 }));
    tick(699);
    assert.ok(!published.includes('first'));
    tick(1);
    assert.equal(published.at(-1), 'first');
    assert.equal(measured, 660);
    pick();
    type('Changed');
    assert.equal(published.at(-1), null);
    tick(300);
    await finish(1, { token: 'second' });
    await report(drawn('first', 'shown'));
    tick(700);
    assert.equal(published.at(-1), null);
    await report(drawn('second', 'shown'));
    assert.equal(published.at(-1), 'second');
});

it('replaces an expired draft once and stops on a second expiry including duplicate reports', async () => {
    const { tick, finish, requests, report } = await live();
    tick(300);
    await finish(0, { token: 'one' });
    await report(drawn('one', 'expired'));
    await report(drawn('one', 'expired'));
    assert.equal(requests[1]?.replacing, 'one');
    await finish(1, { token: 'two' });
    await report(drawn('two', 'expired'));
    tick(4000);
    assert.equal(requests.length, 2);
    assert.ok(screen.queryByText(t('editor.preview.notUpdated')));
});

it('renews a refused visit only once and keeps the previous page visible throughout', async () => {
    const signed: number[] = [];
    const { editor, tick, finish, report, frame } = await live({ addressing: {
        addressOf: async ask => { signed.push(ask.storeId); return 'https://shop.test/fresh'; },
    } });
    tick(300);
    await finish(0, { token: 'one' });
    await report(drawn('one', 'refused'));
    assert.deepEqual(signed, [1]);
    const next = await connectFrame(editor.container);
    assert.ok(next.frame !== frame && next.sent.some(m => m.type === 'show'));
    await next.report(drawn('one', 'refused'));
    tick(4000);
    assert.deepEqual(signed, [1]);
    assert.ok(screen.queryByText(t('editor.preview.notUpdated')));
    assert.ok(frame.isConnected && frame.getAttribute('aria-hidden') === null);
});

it('leaves the good render on a refused edit and recovers with its token as replacing', async () => {
    const { tick, finish, requests, frame, report, sent } = await live();
    tick(300);
    await finish(0, { token: 'one' });
    await report(drawn('one', 'shown'));
    pick();
    type('Incomplete');
    tick(300);
    await finish(1, { path: 'kids[0].t' });
    assert.ok(frame.isConnected);
    assert.ok(screen.queryByText(t('editor.preview.invalid', 'Incomplete › Title')), 'the part and the field are named');
    assert.deepEqual(sent.filter(m => m.type === 'show'), [show('one')]);
    type('Complete');
    tick(300);
    assert.equal(requests[2]?.replacing, 'one');
});

it('keeps unsaved titles through a store change and replays the wanted state to the new origin before activation', async () => {
    const { editor, tick, finish, frame, report } = await live();
    await finish(0, { token: 'opened' });
    await report(drawn('opened', 'shown'));
    pick();
    type('Unsaved');
    await finish(1, { token: 'current' });
    await report(drawn('current', 'shown'));
    store();
    const next = await connectFrame(editor.container);
    assert.equal(new URL(next.frame.src).searchParams.get('draft'), 'current');
    assert.deepEqual(next.sent, [mode('edit'), open('i_bags'), outline('i_bags', ''), phone({ view: 'closed' }), show('current')]);
    assert.ok(frame.isConnected && frame.getAttribute('aria-hidden') === null);
    await report(drawn('current', 'expired'));
    await next.report(drawn('current', 'shown'));
    assert.equal(next.frame.getAttribute('aria-hidden'), null);
    tick(1200);
    assert.match(JSON.stringify(editor.saves[0]?.tree.parts[0]?.values), /Unsaved/);
});

it('read-only editors can try the menu but never keep a draft or add a block', async () => {
    const { tick, requests, report, sent } = await live({}, false);
    await report(addBlockAsked('missing'));
    tick(2000);
    assert.deepEqual(sent[0], mode('edit'));
    assert.equal(requests.length, 0);
    assert.ok(screen.queryByRole('tree'));
});

it('offers the family bar screens and sends the drawer, phone selection and visitor mode without a load', async () => {
    const { frame, sent } = await live();
    const buttons = [...document.querySelectorAll('[data-mm-bp]')];
    assert.deepEqual(buttons.map(b => b.getAttribute('data-mm-bp')), ['phone', 'm', 'l', 'xl']);
    const first = buttons[0];
    assert.ok(first && first.textContent?.includes('768'));
    fireEvent.click(first);
    assert.equal(frame.style.width, '390px');
    assert.equal(frame.style.transform, 'scale(0.76)');
    assert.deepEqual(sent.at(-1), phone({ view: 'drawer' }));
    pick();
    assert.deepEqual(sent.at(-1), phone({ view: 'part', partId: 'i_bags' }));
    fireEvent.click(screen.getByRole('button', { name: t('editor.preview.try') }));
    assert.ok(sent.some(m => m.type === 'mode' && m.mode === 'try'));
    assert.ok(screen.queryByText(t('editor.preview.note.tryIt')));
    fireEvent.click(screen.getByRole('button', { name: t('editor.preview.edit') }));
    assert.deepEqual(sent.filter(m => m.type === 'mode').slice(-2), [mode('try'), mode('edit')]);
    assert.ok(frame.isConnected);
});

it('stands the page in a phone while the menu is looked at on one, and nowhere else', async () => {
    await live();
    const stage = document.querySelector('.mega-menu-editor__stage');
    for (const [name, phone] of [['phone', 'true'], ['l', null]] as const) {
        const button = document.querySelector('[data-mm-bp="' + name + '"]');
        assert.ok(button, name);
        fireEvent.click(button);
        assert.equal(stage?.getAttribute('data-phone'), phone);
    }
});

const column = async () => {
    const editor = drawEditor(editorData({ previews, partKinds: [
        describedItem(), describedKind({ code: 'col', places: ['panel'], placeOfChildren: 'column' }),
    ] }));
    await editor.read(treeOf(storedTree([{ id: 'item', k: 'item', sub: 'mega', link: { k: 'none' },
        kids: [{ id: 'column', k: 'col', w: 6, bw: { standard: { l: 4 } }, hide: { standard: { l: true } }, kids: [] }] }])));
    return connectFrame(editor.container);
};

it('opens Add a block for the column the frame names', async () => {
    const { report } = await column();
    await report(addBlockAsked('column'));
    assert.ok(screen.queryByRole('heading', { name: t('editor.addBlock.title') }));
});

it('names and marks a column on its screen, inheriting widths but never visibility', async () => {
    await column();
    for (const [name, width, hidden] of [['l', 4, true], ['xl', 4, false], ['m', 6, false], ['phone', 6, false]] as const) {
        const button = document.querySelector('[data-mm-bp="' + name + '"]');
        assert.ok(button, name);
        fireEvent.click(button);
        const row = document.querySelector('[data-part-id="column"]');
        assert.ok(row);
        assert.equal(row.textContent, t('editor.tree.column.empty') + t('editor.tree.column.width', width));
        assert.equal(!!row.querySelector('[aria-label*="editor.preview.hidden"]'), hidden);
    }
});

it('does not activate a saved fallback when an in-flight visit finds an expired token', async () => {
    const { editor, tick, finish, frame, report } = await live();
    tick(300);
    await finish(0, { token: 'initial' });
    await report(drawn('initial', 'shown'));
    store();
    const next = await connectFrame(editor.container);
    await next.report(drawn('initial', 'expired'));
    tick(250);
    assert.ok(frame.isConnected && next.frame.getAttribute('aria-hidden') === 'true');
    await finish(1, { token: 'replacement' });
    await next.report(drawn('initial', 'shown'));
    assert.equal(next.frame.getAttribute('aria-hidden'), 'true');
    await next.report(drawn('replacement', 'shown'));
    assert.equal(next.frame.getAttribute('aria-hidden'), null);
});

it('cancels the keep on unmount and never waits forever for an unresponsive frame', async () => {
    const { editor, tick, finish, requests } = await live();
    tick(300);
    await finish(0, { token: 'silent' });
    tick(30000);
    assert.ok(screen.queryByText(t('editor.preview.notUpdated')));
    pick();
    type('More');
    tick(300);
    editor.unmount();
    assert.ok(requests[1]?.signal.aborted);
});
