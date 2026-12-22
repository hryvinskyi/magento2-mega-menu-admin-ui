import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/preact';
import { KitProvider } from '@hryvinskyi/admin-ui';
import {
    campaignVersion, draftVersion, editorData, editorDocument, editorPhrases, editorUrl, editorWording,
    loadAnswer, publishedAnswer, savedAnswer,
} from '../../test/editor-document-fixtures.ts';
import { editorFacts, testKit } from '../../test/editor-harness.tsx';
import { fakeTime } from '../../test/fake-time.ts';
import { pageEditorClient, parseLoadedDraft } from '../adapters/editor-client.ts';
import { parseEditorDocument } from '../adapters/editor-document.ts';
import { EditorIsland } from './EditorIsland.tsx';
import { useLinkedNaming } from './linked-naming.ts';
import { useEditor } from './use-editor.ts';
import { draftOf } from '../application/editor-state.ts';

afterEach(cleanup);
const category = { k: 'cat', id: 8 };
const page = { k: 'cms', id: 'help' };
const named = (reference: typeof category | typeof page, name: string, storeId = 1) =>
    ({ reference, name, storeId, products: null, address: null });
const top = { id: 'top', k: 'item', link: category };
const tree = { v: 1, kids: [top] };
const change = (kind: string, partId = 'top', holderId = '', position = 0) =>
    ({ kind, partId, holderId, position, fields: [] });
const base = {
    tree: JSON.stringify({ v: 1, kids: [{ ...top, kids: [
        { id: 'first', k: 'item', t: { '*': 'First' } },
        { id: 'old_id', k: 'item', link: page },
    ] }] }),
    linked: [named(category, 'Bags'), named(category, 'Taschen', 2), named(page, 'Help'), named(page, 'Hilfe', 2)],
};
const removal = { tree: [change('removed', 'old_id', 'top', 1)], design: [] };
const click = (key: string) => fireEvent.click(screen.getByRole('button', { name: editorWording(key) }));
const select = (key: string, value: string) => fireEvent.change(screen.getByRole('combobox', {
    name: editorWording('editor.version.' + key),
}), { target: { value } });
const settle = () => act(async () => { await setImmediate(); });

async function open(...answers: unknown[]) {
    const data = editorData({ versions: [draftVersion(), campaignVersion()], linked: [named(category, 'Page copy')] });
    const document = parseEditorDocument(editorDocument(data, editorPhrases()));
    const campaigns: unknown[] = [];
    const client = pageEditorClient({
        get: async () => answers.shift(),
        post: async (url, body) => {
            if (url === editorUrl('saveCampaign')) {
                campaigns.push(body);
                return { version: campaignVersion() };
            }
            return url === editorUrl('publish') ? publishedAnswer(8) : savedAnswer(5);
        },
    }, editorUrl);
    const time = fakeTime();
    render(<KitProvider kit={testKit()}>
        <EditorIsland document={document} loading={client} saving={client} counting={client} publishing={client} asking={client}
            campaigns={client} searching={{ find: async () => ({ things: [], more: false }) }}
            frames={{ read: () => 'drawn' }} clock={time.clock} timers={time.timers} logger={{ error: assert.fail }} />
    </KitProvider>);
    await settle();
    return campaigns;
}

it('reopens a nested removal in its original translated section even after that section was renamed', async () => {
    await open({ ...loadAnswer(4, { v: 1, kids: [{ ...top, t: { '*': 'Sale' } }] }),
        comparisonBase: base, linked: [], changes: removal });
    select('storeView', '2');
    click('editor.publish.open');
    assert.match(screen.getByRole('dialog').textContent, /change.removedIn Hilfe Taschen/);
});

it('counts both a move and an edit of one part alongside additions and removals', () => {
    const changes = { tree: [change('added', 'new'), change('removed', 'old'), change('moved'), change('changed')],
        design: [] };
    assert.equal(parseLoadedDraft({ ...loadAnswer(), changes }, '$').changed, 4);
});

it('switches the same item from a category to a page in the selected store view', async () => {
    await open({ ...loadAnswer(4, tree), linked: [named(category, 'Bags')] }, {
        ...loadAnswer(2, { v: 1, kids: [{ ...top, link: page }] }), version: campaignVersion(),
        linked: [named(page, 'Help'), named(page, 'Hilfe', 2)], comparisonBase: base,
        changes: { tree: [change('moved'), { ...change('changed'), fields: [
            { field: 'link', before: JSON.stringify(category), after: JSON.stringify(page) },
        ] }], design: [] },
    });
    select('storeView', '2');
    select('label', '40');
    await settle();
    assert.match(screen.getByRole('treeitem').textContent, /Hilfe/);
    click('editor.publish.schedule');
    assert.match(screen.getByRole('dialog').textContent, /Taschen → Hilfe/);
});

it('refreshes both sides after saving and drops the previous base after publishing', async () => {
    const campaigns = await open({ ...loadAnswer(4, tree), linked: [named(category, 'Before')] },
        { ...loadAnswer(5, tree), comparisonBase: base, linked: [named(category, 'Now')], changes: removal },
        { ...loadAnswer(5, tree), baseKey: 'published', comparisonBase: { tree: JSON.stringify(tree), linked: [] },
            linked: [named(category, 'Published')] },
        { ...loadAnswer(2, tree), baseKey: 'published', version: campaignVersion() });
    click('editor.tabs.design');
    fireEvent.click(screen.getByRole('switch', { name: editorWording('editor.design.bottom') }));
    click('editor.save.draft');
    await settle();
    click('editor.publish.open');
    assert.match(screen.getByRole('dialog').textContent, /change.removedIn Help Bags/);
    click('editor.publish.confirm');
    await settle();
    click('editor.tabs.items');
    assert.match(screen.getByRole('treeitem').textContent, /Published/);
    click('editor.publish.open');
    assert.doesNotMatch(screen.getByRole('dialog').textContent, /change.removedIn/);
    click('editor.publish.cancel');
    select('label', 'new');
    fireEvent.input(screen.getByLabelText(editorWording('editor.campaign.name')), { target: { value: 'Black Friday' } });
    click('editor.campaign.create');
    await settle();
    assert.deepEqual(campaigns, [{ name: 'Black Friday', tree: JSON.stringify(tree), baseKey: 'published' }]);
});

it('keeps the original typed title when a comparison omits linked names', async () => {
    await open({ ...loadAnswer(4, tree), comparisonBase: { tree: base.tree },
        changes: { tree: [change('removed', 'first', 'top')], design: [] } });
    click('editor.publish.open');
    assert.match(screen.getByRole('dialog').textContent, /change.removedIn First Page copy/);
});

it('counts placement beside the tree in the editor badge', async () => {
    await open({ ...loadAnswer(4, tree, undefined, { place: 'manual', storeIds: [1] }),
        changes: { tree: [change('added')], design: [] } });
    assert.ok(screen.queryByText(/^editor.version.badge.changes.other 2 /));
});

it('ignores a late recount from before a reload', async () => {
    let finish: () => void = () => assert.fail('No recount');
    const pending = new Promise<unknown>(resolve => {
        finish = () => resolve({ ...loadAnswer(), changes: removal });
    });
    const answers = [loadAnswer(), pending, loadAnswer(5)];
    const client = pageEditorClient({ get: async () => answers.shift(), post: async () => assert.fail() }, editorUrl);
    const facts = editorFacts(editorData());
    const ports = { ...fakeTime(), loading: client, counting: client, saving: client };
    const logger = { error: (message: string) => assert.fail(message) };
    const { result } = renderHook(() => useEditor(facts, ports, logger));
    await settle();
    act(() => result.current.actions.wentLive());
    act(() => result.current.actions.reload());
    await settle();
    finish();
    await settle();
    const draft = draftOf(result.current.state);
    assert.deepEqual([draft?.revision, draft?.changed], [5, 0]);
});

it('reports a malformed comparison tree at its own path', () => {
    assert.throws(() => parseLoadedDraft({ ...loadAnswer(), comparisonBase: { tree: '{', linked: [] } }, '$'),
        /comparisonBase.*tree/);
});

it('keeps the most recent search name for an unsaved link in its own view', () => {
    const known = [named(category, 'Old')];
    const { result } = renderHook(() => useLinkedNaming(known, 1, [1], [{ id: 1, name: 'English', isDefault: true }]));
    act(() => result.current.learn(category, 'New'));
    assert.equal(result.current.linked(category)?.name, 'New');
});
