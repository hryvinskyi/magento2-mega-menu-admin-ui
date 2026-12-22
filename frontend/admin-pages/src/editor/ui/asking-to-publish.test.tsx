/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** Asking for a draft to be published, through the real screen: by a role that changes menus and may not publish. */
import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { editorData, editorWording as word, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor } from '../../test/editor-harness.tsx';
import type { PublishAsking } from '../application/ports.ts';

afterEach(cleanup);

const on = { at: '2026-12-10 08:30:00', date: '10 Dec', day: 'Thu 10 Dec', time: '08:30' };
const mine = { by: 'marta', on, mine: true };
const theirs = { by: 'olena', on, mine: false };
const mayAsk = (fields: object = {}) => editorData({ may: { change: true, publish: false }, ...fields });
const button = (key: string) => screen.getByRole<HTMLButtonElement>('button', { name: word(key) });
const says = (sentence: string) => waitFor(() => assert.ok(screen.getByText(sentence)));
const asking = (answers: Partial<PublishAsking>): PublishAsking => ({
    askPublish: () => Promise.reject(new Error('Not asked for here')),
    takeBack: () => Promise.reject(new Error('Not asked for here')),
    ...answers,
});

it('saves what is on the screen, then leaves the request, which the asker may take back', async () => {
    const calls: string[] = [];
    const editor = drawEditor(mayAsk(), { asking: asking({
        async askPublish() { calls.push('ask'); return { kind: 'left', asked: mine }; },
        async takeBack() { calls.push('take back'); return null; },
    }) });
    await editor.read(treeOf(storedBar()), undefined, { changed: 1 });
    fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));
    fireEvent.input(screen.getByDisplayValue('Bags'), { target: { value: 'Handbags' } });

    fireEvent.click(button('editor.publish.ask'));
    assert.deepEqual([editor.saves.length, calls.length], [1, 0], 'the request is for the draft the shop has');
    await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
    await says(word('editor.publish.askedNow'));

    fireEvent.click(button('editor.publish.takeBack'));
    await says(word('editor.publish.takenBack'));
    assert.deepEqual(calls, ['ask', 'take back']);
    assert.equal(screen.queryByRole('button', { name: word('editor.publish.takeBack') }), null);
    assert.deepEqual([...editor.missing], [], 'every phrase the screen asked for is one the page ships');
});

it('says who asked already and when, and lets nobody take back what someone else asked for', async () => {
    const editor = drawEditor(mayAsk(), { asking: asking({ askPublish: async () => ({ kind: 'already', asked: theirs }) }) });
    await editor.read(treeOf(storedBar()));

    fireEvent.click(button('editor.publish.ask'));

    await says('editor.publish.askedAlready olena 10 Dec %3');
    assert.equal(screen.queryByRole('button', { name: word('editor.publish.takeBack') }), null);
});

it('says there is nothing to ask for while the draft is what visitors see', async () => {
    const editor = drawEditor(mayAsk(), { asking: asking({ askPublish: async () => ({ kind: 'nothingToPublish' }) }) });
    await editor.read(treeOf(storedBar()));

    fireEvent.click(button('editor.publish.ask'));

    await says(word('editor.publish.nothingToPublish'));
});

it('says which of the two failed, and keeps the request it could not take back', async () => {
    const editor = drawEditor(mayAsk({ asked: mine }), { asking: asking({}) });
    await editor.read(treeOf(storedBar()));

    fireEvent.click(button('editor.publish.takeBack'));
    await says(word('editor.publish.takeBackFailed'));
    assert.ok(button('editor.publish.takeBack'), 'it can be tried again');

    fireEvent.click(button('editor.publish.ask'));
    await says(word('editor.publish.askFailed'));
});

it('is shown to those who may publish, until the draft is published', async () => {
    const editor = drawEditor(editorData({ asked: theirs }));
    await editor.read(treeOf(storedBar()), undefined, { changed: 1 });
    await says('editor.publish.asked olena 10 Dec %3');

    fireEvent.click(button('editor.publish.open'));
    fireEvent.click(button('editor.publish.confirm'));
    await editor.answerPublish({ kind: 'published', version: 7, liveFrom: on });

    assert.equal(screen.queryByText(/^editor\.publish\.asked /), null);
});
