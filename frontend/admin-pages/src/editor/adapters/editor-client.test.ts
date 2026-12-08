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
    invalidTreeAnswer,
    loadAnswer,
    savedAnswer,
    staleDraftAnswer,
    storedBar,
} from '../../test/editor-document-fixtures.ts';
import { parseTree } from '../domain/tree-document.ts';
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
function server(status: number, body: unknown): { readonly client: ReturnType<typeof pageEditorClient>; readonly calls: Call[] } {
    const calls: Call[] = [];
    const fetch: Fetch = (url, init): Promise<HttpResponse> => {
        calls.push({ url, method: String(init.method), body: typeof init.body === 'string' ? init.body : '' });

        return Promise.resolve({ status, redirected: false, text: (): Promise<string> => Promise.resolve(JSON.stringify(body)) });
    };
    const page = createPageClient({ formKey: 'form-key-1', baseUrl: 'https://admin.test/admin/', fetch });

    return { client: pageEditorClient(page, editorUrl), calls };
}

const signal = (): AbortSignal => new AbortController().signal;

/** The tree of the stored bar these tests save. */
function barTree(): Tree {
    const parsed = parseTree(storedBar());
    assert.ok(parsed.ok, 'the fixture is a tree');

    return parsed.tree;
}

describe('reading the draft', () => {
    it('asks the menu’s own load address and answers the tree the server printed, with its revision', async () => {
        const { client, calls } = server(200, loadAnswer());

        const draft = await client.read(signal());

        assert.equal(draft.revision, DRAFT_REVISION);
        assert.deepEqual(draft.tree.parts.map((part) => part.id), ['i_bags', 'i_sale']);
        assert.equal(draft.tree.parts[0]?.kind, 'item');
        assert.equal(calls.length, 1);
        assert.equal(calls[0]?.method, 'GET');
        assert.ok(calls[0]?.url.startsWith(editorUrl('load')), calls[0]?.url);
    });

    it('is refused when what the server printed is no tree, naming the place of the fault inside it', async () => {
        const { client } = server(200, loadAnswer(DRAFT_REVISION, { v: 1, kids: [{ k: 'item' }] }));

        await assert.rejects(
            client.read(signal()),
            (error: unknown) => isContractError(error) && error.path.includes('kids[0].id'),
        );
    });

    it('is refused when the answer carries no revision for the next save to name', async () => {
        const { client } = server(200, { tree: JSON.stringify(storedBar()) });

        await assert.rejects(client.read(signal()), (error: unknown) => isContractError(error) && error.path === place('revision'));
    });
});

describe('saving the draft', () => {
    it('sends the tree in the form the engine reads, against the revision it was read at, and answers the next one', async () => {
        const { client, calls } = server(200, savedAnswer(DRAFT_REVISION + 1));

        const answer = await client.save(barTree(), DRAFT_REVISION, signal());

        assert.deepEqual(answer, { kind: 'saved', revision: DRAFT_REVISION + 1 });
        assert.equal(calls[0]?.method, 'POST');
        assert.ok(calls[0]?.url.startsWith(editorUrl('save')), calls[0]?.url);
        assert.ok(calls[0]?.url.includes('form_key=form-key-1'), calls[0]?.url);
        assert.deepEqual(JSON.parse(calls[0]?.body ?? ''), { tree: JSON.stringify(storedBar()), revision: DRAFT_REVISION });
    });

    it('answers that the tree is wrong, with the place of the fault, when the engine refuses it', async () => {
        const { client } = server(422, invalidTreeAnswer('kids[0].kids[0].ident'));

        const answer = await client.save(barTree(), DRAFT_REVISION, signal());

        assert.deepEqual(answer, { kind: 'refusedTree', path: 'kids[0].kids[0].ident' });
    });

    it('answers that someone else has saved the draft when the revision is no longer its own', async () => {
        const { client } = server(409, staleDraftAnswer());

        const answer = await client.save(barTree(), DRAFT_REVISION, signal());

        assert.deepEqual(answer, { kind: 'stale' });
    });

    it('is refused for a refusal this screen does not know, so that no new one is read as an old one', async () => {
        const { client } = server(422, { refused: 'menu_locked' });

        await assert.rejects(
            client.save(barTree(), DRAFT_REVISION, signal()),
            (error: unknown) => isContractError(error) && error.path === place('refused'),
        );
    });
});
