/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor's screen bound to its endpoints: the draft read as the screen opens, a change put through the kinds and
 * then saved by itself, the revision each save answers carried into the next one, and the two refusals a save can
 * come back with — one the next change tries again after, one that ends the saving until the menu is read again.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, renderHook, type RenderHookResult } from '@testing-library/preact';
import type { Logger } from '@hryvinskyi/admin-ui';
import { DRAFT_REVISION, editorData, loadedBase, readOnlyData } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { startingDesign, startingPlacement } from '../../test/draft-fixtures.ts';
import { editorFacts } from '../../test/editor-harness.tsx';
import { fakeTime } from '../../test/fake-time.ts';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import { draftOf, type EditorState } from '../application/editor-state.ts';
import type { ChangeCounting, DraftContent, DraftLoading, DraftSaving, LoadedDraft, SaveAnswer } from '../application/ports.ts';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { Tree } from '../domain/tree.ts';
import { useEditor, type EditorControls } from './use-editor.ts';

afterEach(cleanup);

interface Sent {
    readonly revision: number;
    readonly tree: number;
}

interface Opened {
    readonly view: RenderHookResult<EditorControls, never>;
    readonly sent: readonly Sent[];
    readonly time: ReturnType<typeof fakeTime>;
    readonly errors: readonly string[];
    reads(): number;
    controls(): EditorControls;
    state(): EditorState;
    /** Answers the reading on its way with a bar whose items are named after `titles`. */
    read(revision?: number, titles?: readonly string[]): Promise<void>;
    /** Answers the save on its way. */
    answerSave(answer: SaveAnswer): Promise<void>;
    /** Changes the title of the first item of the bar, as a person does. */
    edit(title: string): void;
    /** Moves time on, which is when a change due to be saved is sent. */
    advance(ms?: number): void;
}

const barOf = (titles: readonly string[]): Tree => treeOf({
    v: 1,
    kids: titles.map((title, index) => ({ id: `i${index}`, k: 'item', t: { '*': title }, link: { k: 'none' }, sub: 'none' })),
});

const settled = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
};

/** The editor's screen, open on a shop's data, with both its endpoints waiting for the test. */
function open(data: Record<string, unknown> = editorData()): Opened {
    const facts = editorFacts(data);
    const sent: Sent[] = [];
    const errors: string[] = [];
    const logger: Logger = { error: (message: string): void => void errors.push(message) };
    const reading: ((draft: LoadedDraft) => void)[] = [];
    const saving: ((answer: SaveAnswer) => void)[] = [];
    let reads = 0;
    const loading: DraftLoading = {
        read: (): Promise<LoadedDraft> => {
            reads += 1;

            return new Promise<LoadedDraft>((resolve) => void reading.push(resolve));
        },
    };
    const writing: DraftSaving = {
        save: (content: DraftContent, revision: number): Promise<SaveAnswer> => {
            sent.push({ revision, tree: content.tree.revision });

            return new Promise<SaveAnswer>((resolve) => void saving.push(resolve));
        },
    };
    // The count of the changes is the header's to show; the screen's own tests leave it unanswered.
    const counting: ChangeCounting = { count: (): Promise<number> => new Promise<number>(() => undefined) };
    const time = fakeTime();
    const view = renderHook<EditorControls, never>(
        () => useEditor(facts, { loading, saving: writing, counting, timers: time.timers, clock: time.clock }, logger),
    );
    const take = <T, >(waiters: ((value: T) => void)[], what: string): ((value: T) => void) => {
        const waiter = waiters.shift();
        if (waiter === undefined) {
            throw new Error(`No ${what} is waiting`);
        }

        return waiter;
    };
    const controls = (): EditorControls => {
        const current = view.result.current;
        assert.ok(current !== null && current !== undefined, 'the screen is drawn');

        return current;
    };

    return {
        view,
        sent,
        time,
        errors,
        reads: (): number => reads,
        controls,
        state: (): EditorState => controls().state,
        async read(revision = DRAFT_REVISION, titles: readonly string[] = ['Bags', 'Sale']): Promise<void> {
            await act(async () => {
                take(reading, 'reading')({
                    ...loadedBase, tree: barOf(titles), design: startingDesign(), placement: startingPlacement(), revision, changed: 0,
                });
                await settled();
            });
        },
        async answerSave(answer: SaveAnswer): Promise<void> {
            await act(async () => {
                take(saving, 'save')(answer);
                await settled();
            });
        },
        edit(title: string): void {
            const edit: TreeEdit = { kind: 'setField', change: { partId: 'i0', field: 't', value: { '*': title } } };
            act(() => {
                const change = controls().actions.edit;
                assert.ok(change !== null, 'the screen offers to change the menu');
                change(edit);
            });
        },
        advance(ms = SAVE_AFTER_MS): void {
            act(() => time.advance(ms));
        },
    };
}

/** The title of the first item of the bar on the screen. */
function firstTitle(state: EditorState): unknown {
    const draft = draftOf(state);
    assert.ok(draft !== null, 'a draft is on the screen');

    return draft.tree.parts[0]?.values['t'];
}

describe('the screen as it opens', () => {
    it('reads the draft of the menu its document names, once', async () => {
        const editor = open();
        assert.equal(editor.state().status, 'loading');

        await editor.read();

        assert.equal(editor.reads(), 1);
        assert.deepEqual(draftOf(editor.state())?.revision, DRAFT_REVISION);
        assert.deepEqual(editor.errors, []);
    });
});

describe('a change a person makes', () => {
    it('is put through the kinds, shown at once, and saved by itself once the person stops', async () => {
        const editor = open();
        await editor.read();

        editor.edit('Luggage');
        editor.edit('Luggage and bags');

        assert.deepEqual(firstTitle(editor.state()), { '*': 'Luggage and bags' });
        assert.deepEqual(editor.sent, [], 'nothing is saved while the person is still working');
        editor.advance();

        assert.deepEqual(editor.sent, [{ revision: DRAFT_REVISION, tree: 2 }], 'one save for the burst');
        await editor.answerSave({ kind: 'saved', revision: DRAFT_REVISION + 1, headers: [] });
        assert.deepEqual(draftOf(editor.state())?.standing, { kind: 'saved', at: editor.time.now(), asked: false });
    });

    it('is saved against the revision the save before it answered, so a second save needs no reload', async () => {
        const editor = open();
        await editor.read();

        editor.edit('Luggage');
        editor.advance();
        await editor.answerSave({ kind: 'saved', revision: DRAFT_REVISION + 1, headers: [] });
        editor.edit('Bags again');
        editor.advance();

        assert.deepEqual(editor.sent.map((save) => save.revision), [DRAFT_REVISION, DRAFT_REVISION + 1]);
    });

    it('is never saved after the screen has gone away', async () => {
        const editor = open();
        await editor.read();

        editor.edit('Luggage');
        editor.view.unmount();
        editor.advance(SAVE_AFTER_MS * 10);

        assert.deepEqual(editor.sent, []);
    });
});

describe('a draft someone else has saved', () => {
    it('ends the saving, keeps what was typed, and leaves reading the menu again as the way on', async () => {
        const editor = open();
        await editor.read();
        editor.edit('Luggage');
        editor.advance();
        await editor.answerSave({ kind: 'stale' });

        editor.edit('Luggage and bags');
        editor.advance(SAVE_AFTER_MS * 10);

        assert.deepEqual(draftOf(editor.state())?.standing, { kind: 'stale' });
        assert.deepEqual(firstTitle(editor.state()), { '*': 'Luggage and bags' }, 'what was typed is still on the screen');
        assert.equal(editor.sent.length, 1, 'and nothing more is sent');

        act(() => editor.controls().actions.reload());
        await editor.read(DRAFT_REVISION + 3, ['Theirs']);

        assert.equal(editor.reads(), 2);
        assert.deepEqual(firstTitle(editor.state()), { '*': 'Theirs' }, 'the menu they saved is the one on the screen now');
        assert.deepEqual(draftOf(editor.state())?.standing, { kind: 'fresh' });
    });
});

describe('a tree the engine will not read', () => {
    it('names the place of the fault and is tried again by the next change', async () => {
        const editor = open();
        await editor.read();
        editor.edit('Luggage');
        editor.advance();

        await editor.answerSave({ kind: 'refusedTree', path: 'kids[0].link.id' });
        assert.deepEqual(
            draftOf(editor.state())?.standing,
            { kind: 'refusedTree', path: 'Luggage › Links to' },
            'the part by its name and the field by its label'
        );

        editor.edit('Mended');
        editor.advance();

        assert.equal(editor.sent.length, 2);
    });
});

describe('an admin who may not change the menu', () => {
    it('is offered nothing that changes it, and nothing is ever saved', async () => {
        const editor = open(readOnlyData());

        await editor.read();

        assert.equal(editor.controls().actions.edit, null);
        editor.advance(SAVE_AFTER_MS * 10);
        assert.deepEqual(editor.sent, []);
        assert.deepEqual(draftOf(editor.state())?.standing, { kind: 'fresh' });
    });
});
