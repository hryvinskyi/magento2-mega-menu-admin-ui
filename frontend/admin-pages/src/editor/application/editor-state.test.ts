/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where the editor's screen stands: the draft being read, the draft on the screen, or the draft that could not be
 * read — and, once it is there, which part is selected and what the last save answered.
 *
 * The three answers a save can give are three states, told apart by what the server said: accepted, with the
 * revision the next save must name and when it landed; refused because the tree is wrong, which the next change
 * tries again after; and refused because someone else saved, after which nothing is saved any more. In all three
 * the tree on the screen is the one the person typed.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLatestRequest, RequestError } from '@hryvinskyi/admin-ui';
import { DRAFT_REVISION, loadedBase, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { readOf, savedOf, startingDesign, startingPlacement } from '../../test/draft-fixtures.ts';
import type { Tree } from '../domain/tree.ts';
import type { DraftLoading, LoadedDraft } from './ports.ts';
import {
    autosaveStopped,
    draftOf,
    editorReducer,
    openEditor,
    readDraft,
    selectedPart,
    unsaved,
    type DraftOnScreen,
    type EditorEvent,
    type EditorState,
} from './editor-state.ts';

const bar = (): Tree => treeOf(storedBar());

/** The screen after `events`, starting from the editor as it opens. */
const after = (...events: readonly EditorEvent[]): EditorState =>
    events.reduce<EditorState>((state, event) => editorReducer(state, event), openEditor());

/** The draft on the screen; the test fails when nothing is on it. */
function drafted(state: EditorState): DraftOnScreen {
    const draft = draftOf(state);
    assert.ok(draft !== null, 'a draft is on the screen');

    return draft;
}

const read = (): EditorEvent => readOf(bar());

describe('the editor as it opens', () => {
    it('is reading the draft, with no tree of its own to show', () => {
        assert.deepEqual(openEditor(), { status: 'loading' });
        assert.equal(draftOf(openEditor()), null);
    });

    it('shows the draft that was read, with the revision the next save must name and nothing selected', () => {
        const draft = drafted(after(read()));

        assert.deepEqual(draft.tree.parts.map((part) => part.id), ['i_bags', 'i_sale']);
        assert.equal(draft.revision, DRAFT_REVISION);
        assert.equal(draft.selected, null);
        assert.equal(unsaved(draft), false);
        assert.equal(autosaveStopped(draft), false);
    });

    it('is its own state when the draft could not be read, never an empty tree', () => {
        const state = after({ type: 'unread', failure: { kind: 'timeout', reason: null } });

        assert.deepEqual(state, { status: 'failed', failure: { kind: 'timeout', reason: null } });
        assert.equal(draftOf(state), null);
    });
});

describe('reading the draft', () => {
    it('shows the tree the endpoint answered, through the one request a newer reading replaces', async () => {
        const events: EditorEvent[] = [];
        const loading: DraftLoading = {
            read: async (): Promise<LoadedDraft> => ({
                ...loadedBase,
                tree: bar(),
                design: startingDesign(),
                placement: startingPlacement(),
                revision: DRAFT_REVISION,
                changed: 0,
            }),
        };

        await readDraft(loading, createLatestRequest(() => undefined), (event) => void events.push(event), 31);

        assert.deepEqual(events.map((event) => event.type), ['reading', 'read']);
        assert.equal(drafted(after(...events)).revision, DRAFT_REVISION);
    });

    it('ends in the failure when the endpoint fails, reporting why', async () => {
        const events: EditorEvent[] = [];
        const reported: unknown[] = [];
        const loading: DraftLoading = { read: (): Promise<LoadedDraft> => Promise.reject(new RequestError('network')) };

        await readDraft(loading, createLatestRequest((error) => void reported.push(error)), (event) => void events.push(event), 31);

        assert.deepEqual(after(...events), { status: 'failed', failure: { kind: 'network', reason: null } });
        assert.equal(reported.length, 1);
    });
});

describe('which part is selected', () => {
    it('is the part the screen chose, read from the tree rather than kept beside it', () => {
        const draft = drafted(after(read(), { type: 'selected', partId: 'i_sale' }));

        assert.equal(draft.selected, 'i_sale');
        assert.equal(selectedPart(draft)?.id, 'i_sale');
    });

    it('is nothing once the part it names has left the tree', () => {
        const left = treeOf({ v: 1, kids: [{ id: 'i_bags', k: 'item', link: { k: 'none' }, sub: 'none' }] });
        const draft = drafted(after(read(), { type: 'selected', partId: 'i_sale' }, { type: 'changed', tree: left }));

        assert.equal(selectedPart(draft), null);
    });
});

describe('what a save answered', () => {
    const changed = (): EditorEvent => ({ type: 'changed', tree: { ...bar(), revision: 3 } });

    it('is the revision the next save must name, and when it landed, once the server accepted it', () => {
        const draft = drafted(after(
            read(),
            changed(),
            { type: 'saveStarted' },
            savedOf(DRAFT_REVISION + 1, 3, 1_767_225_600_000),
        ));

        assert.deepEqual(draft.standing, { kind: 'saved', at: 1_767_225_600_000, asked: false });
        assert.equal(draft.revision, DRAFT_REVISION + 1);
        assert.equal(unsaved(draft), false);
    });

    it('leaves a change made while the save was in flight unsaved, so the next save carries it', () => {
        const draft = drafted(after(
            read(),
            changed(),
            { type: 'saveStarted' },
            { type: 'changed', tree: { ...bar(), revision: 4 } },
            savedOf(DRAFT_REVISION + 1, 3, 1_767_225_600_000),
        ));

        assert.equal(unsaved(draft), true);
    });

    it('keeps the tree on the screen and names the place of the fault when the engine refused the tree', () => {
        const draft = drafted(after(read(), changed(), { type: 'saveStarted' }, { type: 'saveRefusedTree', path: 'kids[0].kids[0].ident' }));

        assert.deepEqual(draft.standing, { kind: 'refusedTree', path: 'kids[0].kids[0].ident' });
        assert.deepEqual(draft.tree.parts.map((part) => part.id), ['i_bags', 'i_sale']);
        assert.equal(autosaveStopped(draft), false, 'the next change tries again');
        assert.equal(unsaved(draft), true);
    });

    it('stops saving, and keeps the tree, when someone else has saved the draft', () => {
        const draft = drafted(after(read(), changed(), { type: 'saveStarted' }, { type: 'saveStale' }));

        assert.deepEqual(draft.standing, { kind: 'stale' });
        assert.deepEqual(draft.tree.parts.map((part) => part.id), ['i_bags', 'i_sale']);
        assert.equal(autosaveStopped(draft), true);
        assert.equal(unsaved(draft), true);
    });

    it('is the request’s own failure when nothing came back, which the next change tries again after', () => {
        const draft = drafted(after(read(), changed(), { type: 'saveStarted' }, { type: 'saveFailed', failure: { kind: 'network', reason: null } }));

        assert.deepEqual(draft.standing, { kind: 'failed', failure: { kind: 'network', reason: null } });
        assert.equal(autosaveStopped(draft), false);
    });

    it('says no more of the headers a publish would take once the menu was published with them', () => {
        const saved = after(read(), savedOf(5, 0, 1, { headers: [{ storeId: 1, heldBy: null }] }));

        assert.deepEqual(drafted(editorReducer(saved, { type: 'comparing' })).headers?.length, 1);
        assert.deepEqual(drafted(editorReducer(saved, { type: 'wentLive' })).headers, []);
    });

    it('still knows its own first publish after a comparison answered before the menu went live', () => {
        const counted = (revision: number, baseKey: string, live: Tree | null): EditorEvent => ({
            type: 'counted',
            result: {
                ...loadedBase, tree: bar(), design: startingDesign(), placement: startingPlacement(), revision, baseKey,
                changed: 1, comparisonBase: live === null ? null : { tree: live },
            },
        });
        const draft = drafted(after(
            read(),
            { type: 'publishing', revision: DRAFT_REVISION },
            savedOf(DRAFT_REVISION + 1, 3, 1),
            counted(DRAFT_REVISION + 1, 'draft', null),
            savedOf(DRAFT_REVISION + 2, 3, 2),
            counted(DRAFT_REVISION + 2, 'published', bar()),
        ));

        assert.notEqual(draft.standing.kind, 'stale');
    });

    it('is told nothing by an event of a draft that is no longer on the screen', () => {
        const state = after(read(), { type: 'reading' }, savedOf(99, 3, 1));

        assert.deepEqual(state, { status: 'loading' });
    });
});

describe('a change the kinds refused', () => {
    it('is said, and is said no more once the screen has changed something else', () => {
        const refused = after(read(), { type: 'changeRefused', refusal: { code: 'kind-may-not-stand-here', partId: 'b1', kind: 'links', place: 'top' } });

        assert.deepEqual(drafted(refused).refusal, { code: 'kind-may-not-stand-here', partId: 'b1', kind: 'links', place: 'top' });
        assert.equal(drafted(editorReducer(refused, { type: 'changed', tree: bar() })).refusal, null);
        assert.equal(drafted(editorReducer(refused, { type: 'refusalDismissed' })).refusal, null);
    });
});

describe('the draft read again', () => {
    it('is read from the server once more, whatever was on the screen', () => {
        const typed = after(read(), { type: 'changed', tree: { ...bar(), revision: 7 } }, { type: 'saveStale' });

        const again = editorReducer(typed, { type: 'reading' });

        assert.deepEqual(again, { status: 'loading' });
        assert.deepEqual(drafted(editorReducer(again, readOf(bar(), 9))).standing, { kind: 'fresh' });
        assert.equal(drafted(editorReducer(again, readOf(bar(), 9))).revision, 9);
    });
});
