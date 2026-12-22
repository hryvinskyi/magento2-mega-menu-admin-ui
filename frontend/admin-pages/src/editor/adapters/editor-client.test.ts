/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor asks of its two endpoints and what it makes of their answers, through the page's own JSON client
 * over a server a test answers for: the draft read as the tree the editor works with, the tree sent back in the form
 * the engine prints and reads, and the two refusals of a save — a tree the engine will not read, and a draft someone
 * else has saved — each read as an answer rather than a failure, which is what lets the screen tell them apart.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { at, createPageClient, isContractError, type Fetch, type HttpResponse } from '@hryvinskyi/admin-ui';
import {
    DRAFT_REVISION,
    editorUrl,
    headerTakeover,
    loadAnswer,
    savedAnswer,
    staleDraftAnswer,
    storedBar,
    storedDesign,
} from '../../test/editor-document-fixtures.ts';
import { startingDesign, startingPlacement } from '../../test/draft-fixtures.ts';
import type { DraftContent } from '../application/ports.ts';
import { withBarFrom, withChoice } from '../domain/menu-design.ts';
import { parseTree } from '../domain/tree-document.ts';
import { mintedId } from '../domain/part-ids.ts';
import type { Tree } from '../domain/tree.ts';
import { pageEditorClient } from './editor-client.ts';

/** The place a member of the document stands, as the kit's readers name it. */
const place = (...keys: readonly (string | number)[]): string =>
    keys.reduce<string>((path, key) => (typeof key === 'number' ? `${path}[${key}]` : at(path, key)), '$');

interface Call {
    readonly url: string;
    readonly method: string;
    readonly body: string;
}

/** A server that answers every request with one status and body, recording what it was asked. */
function server(status: number, body: unknown, load = editorUrl('load')): { readonly client: ReturnType<typeof pageEditorClient>; readonly calls: Call[] } {
    const calls: Call[] = [];
    const fetch: Fetch = (url, init): Promise<HttpResponse> => {
        calls.push({ url, method: String(init.method), body: typeof init.body === 'string' ? init.body : '' });

        return Promise.resolve({ status, redirected: false, text: (): Promise<string> => Promise.resolve(JSON.stringify(body)) });
    };
    const page = createPageClient({ formKey: 'form-key-1', baseUrl: 'https://admin.test/admin/', fetch });

    return { client: pageEditorClient(page, name => name === 'load' ? load : editorUrl(name)), calls };
}

const signal = (): AbortSignal => new AbortController().signal;

/** One change of the tree, as the server describes it. */
const treeChange = () => ({
    kind: 'set',
    partId: 'i_bags',
    holderId: '',
    position: 0,
    fields: [{ field: 't', before: '"Bags"', after: '"Handbags"' }],
});

/** The tree of the stored bar these tests save. */
function barTree(): Tree {
    const parsed = parseTree(storedBar());
    assert.ok(parsed.ok, 'the fixture is a tree');

    return parsed.tree;
}

/** What a save of the stored bar carries: the tree, and the Design and placement the draft was read with. */
const content = (): DraftContent => ({ tree: barTree(), design: startingDesign(), placement: startingPlacement() });

describe('reading the draft', () => {
    it('replaces a deep link selection without losing other query members on reload and recount', async () => {
        const { client, calls } = server(200, loadAnswer(), editorUrl('load') + '?version=40&view=1');
        await client.read(signal(), 31);
        await client.count(31, signal());
        assert.deepEqual(calls.map(call => new URL(call.url).searchParams.getAll('version')), [['31'], ['31']]);
        assert.ok(calls.every(call => new URL(call.url).searchParams.get('view') === '1'));
    });

    it('gives each reading a mark of its own, so parts added to a campaign and to the regular menu never share a name', async () => {
        const { client } = server(200, loadAnswer());
        const [first, second] = [await client.read(signal(), 31), await client.read(signal(), 31)];
        const minted = [mintedId(first.tree.nextId), mintedId(second.tree.nextId)];
        assert.notEqual(minted[0], minted[1]);
        for (const id of minted) {
            assert.match(id, /^[A-Za-z0-9_-]{1,40}$/, 'the stored form accepts it');
        }
    });

    it('keeps a future publication separate from going live', async () => {
        const liveFrom = { at: '2027-01-19 08:30:00', date: '19 Jan', day: 'Tue 19 Jan', time: '09:30' };
        const { client, calls } = server(200, { version: 8, pending: { liveFrom } });
        const answer = await client.publish(signal(), { revision: 17, note: 'Bags first', at: '2027-01-19T09:30' });
        assert.deepEqual(JSON.parse(calls[0]?.body ?? '{}'), { revision: 17, note: 'Bags first', at: '2027-01-19T09:30' });
        assert.deepEqual(answer, { kind: 'scheduled', liveFrom });
    });

    it('maps a server refusal when the shop clock has caught up', async () => {
        const { client } = server(422, { refused: 'time_not_ahead' });
        assert.deepEqual(await client.publish(signal(), { revision: 17, note: '', at: '2027-01-19T09:30' }), { kind: 'timeNotAhead' });
    });

    it('tells a request that was left from one that stood already, and from a draft with nothing to publish', async () => {
        const asked = { by: 'Olena', on: { at: '2027-01-18 08:30:00', date: '18 Jan', day: 'Mon 18 Jan', time: '09:30' }, mine: true };
        const left = server(200, { asked, already: false });
        assert.deepEqual(await left.client.askPublish(signal()), { kind: 'left', asked });
        assert.equal(left.calls[0]?.url.startsWith(editorUrl('askPublish')), true);
        assert.deepEqual(await server(200, { asked, already: true }).client.askPublish(signal()), { kind: 'already', asked });
        assert.deepEqual(await server(422, { refused: 'nothing_to_publish' }).client.askPublish(signal()), { kind: 'nothingToPublish' });
    });

    it('answers the request that still stands once this admin took their own back', async () => {
        const { client, calls } = server(200, { asked: null });

        assert.equal(await client.takeBack(signal()), null);
        assert.equal(calls[0]?.url.startsWith(editorUrl('askPublishCancel')), true);
    });

    it('asks the menu’s own load address and answers the tree the server printed, with its revision', async () => {
        const { client, calls } = server(200, loadAnswer());

        const draft = await client.read(signal());

        assert.equal(draft.revision, DRAFT_REVISION);
        assert.deepEqual(draft.tree.parts.map((part) => part.id), ['i_bags', 'i_sale']);
        assert.equal(draft.tree.parts[0]?.kind, 'item');
        assert.deepEqual(draft.design, startingDesign());
        assert.deepEqual(draft.placement, startingPlacement());
        assert.equal(calls.length, 1);
        assert.equal(calls[0]?.method, 'GET');
        assert.ok(calls[0]?.url.startsWith(editorUrl('load')), calls[0]?.url);
    });

    it('rejects a load with no usable campaign base', async () => {
        const { client } = server(200, { ...loadAnswer(), baseKey: '' });
        await assert.rejects(client.read(signal()), (error: unknown) => isContractError(error) && error.path === place('baseKey'));
    });

    it('is refused when what the server printed is no tree, naming the place of the fault inside it', async () => {
        const { client } = server(200, loadAnswer(DRAFT_REVISION, { v: 1, kids: [{ k: 'item' }] }));

        await assert.rejects(
            client.read(signal()),
            (error: unknown) => isContractError(error) && error.path.includes('kids[0].id'),
        );
    });

    it('is refused when the Design it answers is not one, naming the place of the fault', async () => {
        const { client } = server(200, loadAnswer(DRAFT_REVISION, storedBar(), { ...storedDesign(), anim: 'spin' }));

        await assert.rejects(client.read(signal()), (error: unknown) => isContractError(error) && error.path === place('design', 'anim'));
    });

    it('asks for the version it reads by its id, and answers how many changes the server counts in it', async () => {
        const { client, calls } = server(200, { ...loadAnswer(), changes: { tree: [treeChange()], design: [treeChange().fields[0], treeChange().fields[0]] } });

        const draft = await client.read(signal(), 40);

        assert.equal(draft.changed, 3);
        assert.ok(calls[0]?.url.startsWith(`${editorUrl('load')}?version=40&`), String(calls[0]?.url));
    });

    it('counts the changes of a version as the server counts them, after a save moved it on', async () => {
        const { client, calls } = server(200, { ...loadAnswer(), changes: { tree: [treeChange()], design: [] } });

        assert.equal(await client.count(31, signal()), 1);
        assert.ok(calls[0]?.url.startsWith(`${editorUrl('load')}?version=31&`), String(calls[0]?.url));
    });

    it('is refused when what it counts is no list of changes, naming where it stands', async () => {
        const { client } = server(200, { ...loadAnswer(), changes: { tree: [{ kind: 'set' }], design: [] } });

        await assert.rejects(client.count(31, signal()), (error: unknown) => isContractError(error) && error.path === place('changes', 'tree', 0, 'partId'));
    });

    it('is refused when the answer carries no revision for the next save to name', async () => {
        const { client } = server(200, { tree: JSON.stringify(storedBar()) });

        await assert.rejects(client.read(signal()), (error: unknown) => isContractError(error) && error.path === place('revision'));
    });
});

describe('saving the draft', () => {
    it('sends the tree in the form the engine reads, against the revision it was read at, and answers the next one', async () => {
        const { client, calls } = server(200, savedAnswer(DRAFT_REVISION + 1));

        const answer = await client.save(content(), DRAFT_REVISION, signal());

        assert.deepEqual(answer, { kind: 'saved', revision: DRAFT_REVISION + 1, headers: [] });
        assert.equal(calls[0]?.method, 'POST');
        assert.ok(calls[0]?.url.startsWith(editorUrl('save')), calls[0]?.url);
        assert.ok(calls[0]?.url.includes('form_key=form-key-1'), calls[0]?.url);
        assert.equal(JSON.parse(calls[0]?.body ?? '').tree, JSON.stringify(storedBar()));
        assert.equal(JSON.parse(calls[0]?.body ?? '').revision, DRAFT_REVISION);
    });

    it('sends the Design and the placement beside the tree, every key of the Design as it stands', async () => {
        const { client, calls } = server(200, savedAnswer(DRAFT_REVISION + 1));
        const design = withBarFrom(withChoice(startingDesign(), 'submenus', 'needed'), { code: 'standard', barFrom: 'm' }, 'l');

        await client.save({ ...content(), design, placement: { place: 'manual', storeIds: [2] } }, DRAFT_REVISION, signal());

        const body = JSON.parse(calls[0]?.body ?? '');
        assert.deepEqual(body.design, { ...storedDesign(), submenus: 'needed', from: { standard: 'l' } });
        assert.deepEqual(body.placement, { place: 'manual', storeIds: [2] });
    });

    it('answers the headers a publish would now take, as the accepted save says them', async () => {
        const { client } = server(200, savedAnswer(DRAFT_REVISION + 1, [headerTakeover(2, { id: 9, name: 'Trade menu' })]));

        const answer = await client.save(content(), DRAFT_REVISION, signal());

        assert.deepEqual(answer, {
            kind: 'saved',
            revision: DRAFT_REVISION + 1,
            headers: [{ storeId: 2, heldBy: { id: 9, name: 'Trade menu' } }],
        });
    });

    const refusals: readonly (readonly [string, string, string, string])[] = [
        ['the tree', 'invalid_tree', 'kids[0].kids[0].ident', 'refusedTree'],
        ['the Design', 'invalid_design', 'design.hl', 'refusedDesign'],
        ['the placement', 'invalid_placement', 'placement.stores', 'refusedPlacement'],
    ];

    for (const [what, code, path, kind] of refusals) {
        it(`answers that ${what} is wrong, with the place of the fault, when the engine refuses it`, async () => {
            const { client } = server(422, { refused: code, path });

            const answer = await client.save(content(), DRAFT_REVISION, signal());

            assert.deepEqual(answer, { kind, path });
        });
    }

    it('answers that someone else has saved the draft when the revision is no longer its own', async () => {
        const { client } = server(409, staleDraftAnswer());

        const answer = await client.save(content(), DRAFT_REVISION, signal());

        assert.deepEqual(answer, { kind: 'stale' });
    });

    it('is refused for a refusal this screen does not know, so that no new one is read as an old one', async () => {
        const { client } = server(422, { refused: 'menu_locked' });

        await assert.rejects(
            client.save(content(), DRAFT_REVISION, signal()),
            (error: unknown) => isContractError(error) && error.path === place('refused'),
        );
    });
});
