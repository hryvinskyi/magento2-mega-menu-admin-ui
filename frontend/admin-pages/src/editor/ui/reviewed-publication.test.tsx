/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { createPageClient, KitProvider } from '@hryvinskyi/admin-ui';
import {
    editorData, editorDocument, editorPhrases, editorUrl, editorWording, loadAnswer, savedAnswer, publishedAnswer, staleDraftAnswer,
} from '../../test/editor-document-fixtures.ts';
import { testKit } from '../../test/editor-harness.tsx';
import { fakeTime } from '../../test/fake-time.ts';
import { pageEditorClient } from '../adapters/editor-client.ts';
import { parseEditorDocument } from '../adapters/editor-document.ts';
import { EditorIsland } from './EditorIsland.tsx';

afterEach(cleanup);
const settle = () => act(async () => { await setImmediate(); });
const button = (key: string) => screen.getByRole<HTMLButtonElement>('button', { name: editorWording(key) });
const publish = () => button('editor.publish.open');
const retry = () => fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
const tree = (name: string) => ({
    v: 1, kids: [{ id: 'bags', k: 'item', t: { '*': name }, link: { k: 'none' }, sub: 'none' }],
});
const base = { tree: JSON.stringify(tree('Bags')), linked: [] };
const saved = {
    ...loadAnswer(12, tree('Packs')), comparisonBase: base,
    changes: { tree: [{ kind: 'changed', partId: 'bags', holderId: '', position: 0, fields: [
        { field: 't', before: '{"*":"Bags"}', after: '{"*":"Packs"}' },
    ] }], design: [] },
};

async function open(loads: unknown[], conflict = false, answers: { publish?: unknown; saves?: number[] } = {}) {
    const writes: unknown[] = [];
    const errors: string[] = [];
    const client = pageEditorClient(createPageClient({
        baseUrl: 'https://admin.test/admin/', formKey: 'example',
        async fetch(url, init) {
            const writing = init.method === 'POST';
            const publishing = url.startsWith(editorUrl('publish'));
            if (writing && typeof init.body === 'string') writes.push(JSON.parse(init.body));
            const body = publishing ? await answers.publish : writing ? savedAnswer(answers.saves?.shift() ?? 12) : await loads.shift();
            if (body instanceof Error) throw body;
            const answer = publishing ? (conflict ? staleDraftAnswer() : publishedAnswer(8)) : body;
            return { status: publishing && conflict ? 409 : 200, redirected: false, text: async () => JSON.stringify(answer) };
        },
    }), editorUrl);
    const page = parseEditorDocument(editorDocument(editorData(), editorPhrases()));
    render(<KitProvider kit={testKit()}>
        <EditorIsland document={page} loading={client} saving={client} counting={client} publishing={client} asking={client}
            campaigns={client} searching={{ find: async () => ({ things: [], more: false }) }}
            frames={{ read: () => 'drawn' }} {...fakeTime()} logger={{ error: message => errors.push(message) }} />
    </KitProvider>);
    await settle();
    return { writes, errors };
}

async function saveTitle() {
    fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));
    fireEvent.input(screen.getByDisplayValue('Bags'), { target: { value: 'Packs' } });
    fireEvent.click(button('editor.save.draft'));
    await settle();
}

it('publishes the revision returned by the save and requires another review after a conflict', async () => {
    const { writes, errors } = await open([loadAnswer(11, tree('Bags')), saved, loadAnswer(13, tree('Travel'))], true);
    await saveTitle();
    fireEvent.click(publish());
    fireEvent.click(button('editor.publish.confirm'));
    await settle();
    const stale = () => !!screen.queryByText(editorWording('editor.save.stale'));
    assert.deepEqual({ publications: writes.slice(1), stale: stale() }, { publications: [{ revision: 12, note: '' }], stale: true });
    fireEvent.click(screen.getByRole('button', { name: 'kit.strip.dismiss' }));
    assert.ok(!stale());
    fireEvent.click(publish());
    assert.ok(stale() && screen.queryByText(editorWording('editor.publish.blocked')), 'the reason is said again');
    assert.ok(!screen.queryByRole('dialog'));
    assert.ok(!screen.queryByText(/^editor\.publish\.published/));
    assert.deepEqual(errors, []);
    fireEvent.click(button('editor.save.reload'));
    await settle();
    assert.ok(screen.getByRole('treeitem', { name: /Travel/ }));
    assert.ok(!publish().disabled && !screen.queryByRole('dialog'));
});

it('prevents confirmation while the comparison is pending and after it reveals a newer draft', async () => {
    let finish: () => void = () => { assert.fail('No comparison'); };
    const pending = new Promise<unknown>(resolve => { finish = () => resolve(loadAnswer(13, tree('Other'))); });
    const { writes } = await open([{ ...loadAnswer(11, tree('Packs')), changes: saved.changes }, pending]);
    fireEvent.click(screen.getByRole('treeitem', { name: /Packs/ }));
    fireEvent.input(screen.getByDisplayValue('Packs'), { target: { value: 'Travel' } });
    fireEvent.click(button('editor.save.draft'));
    await settle();
    fireEvent.click(publish());
    const actionable = !!screen.queryByRole('dialog') && !button('editor.publish.confirm').disabled;
    finish();
    await settle();
    assert.deepEqual({ actionable, stillOpen: !!screen.queryByRole('dialog') }, { actionable: false, stillOpen: false });
    assert.ok(screen.getByDisplayValue('Travel'));
    assert.ok(button('editor.save.reload'));
    assert.equal(writes.length, 1);
});

it('retries only the failed comparison and restores the change count, publication and campaign creation', async () => {
    const { writes } = await open([loadAnswer(11, tree('Bags')), new Error('Offline'), saved]);
    await saveTitle();
    assert.ok(screen.queryByText(editorWording('editor.comparison.failed')), 'the failed read has a visible action');
    assert.ok(!screen.queryByText(editorWording('editor.version.badge.same')));
    assert.ok(!screen.queryByRole('option', { name: editorWording('editor.campaign.new') }));
    retry();
    await settle();
    assert.ok(screen.getByDisplayValue('Packs'));
    assert.ok(screen.getByText(/^editor\.version\.badge\.changes\.one 1 /));
    assert.ok(screen.getByRole('option', { name: editorWording('editor.campaign.new') }));
    fireEvent.click(publish());
    assert.ok(!button('editor.publish.confirm').disabled);
    assert.equal(writes.length, 1);
});

it('does not adopt someone else’s publication on retry after a save', async () => {
    await open([loadAnswer(11, tree('Bags')), new Error('Offline'), {
        ...loadAnswer(12, tree('Packs')), baseKey: 'other', comparisonBase: base,
    }]);
    await saveTitle();
    assert.ok(screen.queryByText(editorWording('editor.comparison.failed')), 'retry needs the original save context');
    retry();
    await settle();
    assert.ok(button('editor.save.reload'));
    fireEvent.click(publish());
    assert.ok(!screen.queryByRole('dialog'));
});

it('asks for the comparison that failed again when the person publishes, and opens on its answer', async () => {
    const { writes } = await open([loadAnswer(11, tree('Bags')), new Error('Offline'), new Error('Offline'), saved]);
    await saveTitle();
    const failed = () => screen.queryByText(editorWording('editor.comparison.failed'));
    fireEvent.click(publish());
    await settle();
    assert.ok(failed() && !screen.queryByRole('dialog'), 'no drawer opens on changes nobody compared');
    fireEvent.click(publish());
    await settle();
    assert.ok(!failed() && !button('editor.publish.confirm').disabled);
    assert.equal(writes.length, 1);
});

it('keeps unsaved typing and the new live base when retrying the comparison after publication', async () => {
    const { writes } = await open([saved, new Error('Offline'), {
        ...loadAnswer(12, tree('Packs')), baseKey: 'published', comparisonBase: { tree: JSON.stringify(tree('Packs')) },
    }]);
    fireEvent.click(publish());
    fireEvent.click(button('editor.publish.confirm'));
    await settle();
    assert.ok(screen.queryByText(editorWording('editor.comparison.failed')), 'the new baseline needs a retry');
    fireEvent.click(screen.getByRole('treeitem', { name: /Packs/ }));
    fireEvent.input(screen.getByDisplayValue('Packs'), { target: { value: 'Travel' } });
    retry();
    await settle();
    assert.ok(screen.getByDisplayValue('Travel'));
    assert.ok(!button('editor.save.draft').disabled);
    assert.ok(screen.getByText(editorWording('editor.version.badge.same')));
    assert.equal(writes.length, 1);
});

const edited = {
    ...loadAnswer(13, tree('Travel')), baseKey: 'published', comparisonBase: { tree: JSON.stringify(tree('Packs')) },
    changes: { tree: [{ kind: 'changed', partId: 'bags', holderId: '', position: 0, fields: [
        { field: 't', before: '{"*":"Packs"}', after: '{"*":"Travel"}' },
    ] }], design: [] },
};

for (const [rule, publishes, reads] of [
    ['before the published menu was compared', undefined, [new Error('Offline'), edited]],
    ['after no answer to the publish came back', new Error('Offline'), [edited]],
] as const) {
    it(`takes the menu it published itself for the one that is live when the draft is saved again ${rule}`, async () => {
        const { writes } = await open([saved, ...reads], false, { publish: publishes, saves: [13] });
        fireEvent.click(publish());
        fireEvent.click(button('editor.publish.confirm'));
        await settle();
        fireEvent.click(screen.getByRole('treeitem', { name: /Packs/ }));
        fireEvent.input(screen.getByDisplayValue('Packs'), { target: { value: 'Travel' } });
        fireEvent.click(button('editor.save.draft'));
        await settle();
        assert.equal(writes.length, 2);
        assert.ok(!screen.queryByText(editorWording('editor.save.stale')), 'nobody else changed the menu');
        assert.ok(screen.getByText(/^editor\.version\.badge\.changes\.one 1 /));
    });
}
