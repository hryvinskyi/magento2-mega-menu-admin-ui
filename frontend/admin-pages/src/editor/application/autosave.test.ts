/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The draft saving itself as a person works: one save for a burst of changes, one save on its way at a time, a
 * change made while a save is on its way carried by the next one, and the three answers of a save turned into what
 * the screen stands at — including the one that stops the saving for good.
 *
 * Time is a test's to move here: the wait between a change and the save is run by hand, so what is proven is the
 * waiting rather than how long it takes.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RequestError } from '@hryvinskyi/admin-ui';
import { DRAFT_REVISION, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { readOf, startingDesign, startingPlacement } from '../../test/draft-fixtures.ts';
import { fakeTime } from '../../test/fake-time.ts';
import { withChoice, type MenuDesign } from '../domain/menu-design.ts';
import { withPlace, type Placement } from '../domain/placement.ts';
import type { Tree } from '../domain/tree.ts';
import { createAutosave, SAVE_AFTER_MS, type Autosave } from './autosave.ts';
import { draftOf, editorReducer, openEditor, unsaved, type EditorEvent, type EditorState } from './editor-state.ts';
import type { DraftContent, DraftSaving, SaveAnswer } from './ports.ts';

interface Save {
    readonly revision: number;
    /** The tree's own counter, which says which change the save carries. */
    readonly tree: number;
}

interface Running {
    readonly autosave: Autosave;
    readonly time: ReturnType<typeof fakeTime>;
    /** Every save sent, in order. */
    readonly sent: Save[];
    /** The Design and the placement each save carried, in order. */
    readonly carried: { readonly design: MenuDesign; readonly placement: Placement }[];
    /** What the screen stands at now. */
    state(): EditorState;
    /** Answers the save on its way; the saving carries on with its answer. */
    answer(answer: SaveAnswer): Promise<void>;
    /** Fails the save on its way as a request. */
    fail(error: unknown): Promise<void>;
    /** Changes the tree, as a person does. */
    change(): void;
    /** Changes the Design or the placement, as a person does. */
    set(event: EditorEvent): void;
    readonly reported: unknown[];
}

/** An editor with a draft on its screen and a save that waits for the test. */
function running(): Running {
    const bar: Tree = treeOf(storedBar());
    const time = fakeTime();
    const sent: Save[] = [];
    const carried: { readonly design: MenuDesign; readonly placement: Placement }[] = [];
    const waiting: ((answer: SaveAnswer) => void)[] = [];
    const failing: ((error: unknown) => void)[] = [];
    const reported: unknown[] = [];
    let state: EditorState = editorReducer(openEditor(), readOf(bar));
    const dispatch = (event: EditorEvent): void => {
        state = editorReducer(state, event);
    };
    const saving: DraftSaving = {
        save: (content: DraftContent, revision: number): Promise<SaveAnswer> => {
            sent.push({ revision, tree: content.tree.revision });
            carried.push({ design: content.design, placement: content.placement });

            return new Promise<SaveAnswer>((resolve, reject) => {
                waiting.push(resolve);
                failing.push(reject);
            });
        },
    };
    const autosave = createAutosave({
        saving,
        timers: time.timers,
        clock: time.clock,
        dispatch,
        state: (): EditorState => state,
        report: (error: unknown): void => void reported.push(error),
        whereIs: (path, tree): string => `${path} of the menu at revision ${String(tree.revision)}`,
    });
    let counter = bar.revision;
    const settled = async (): Promise<void> => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
    };

    return {
        autosave,
        time,
        sent,
        carried,
        state: (): EditorState => state,
        reported,
        change(): void {
            counter += 1;
            dispatch({ type: 'changed', tree: { ...bar, revision: counter } });
            autosave.changed();
        },
        set(event: EditorEvent): void {
            dispatch(event);
            autosave.changed();
        },
        async answer(answer: SaveAnswer): Promise<void> {
            const resolve = waiting.shift();
            failing.shift();
            assert.ok(resolve !== undefined, 'a save is on its way');
            resolve(answer);
            await settled();
        },
        async fail(error: unknown): Promise<void> {
            const reject = failing.shift();
            waiting.shift();
            assert.ok(reject !== undefined, 'a save is on its way');
            reject(error);
            await settled();
        },
    };
}

/** The standing of the draft on the screen. */
function standing(state: EditorState): string {
    assert.equal(state.status, 'ready');

    return state.status === 'ready' ? state.draft.standing.kind : '';
}

describe('a burst of changes', () => {
    it('is saved once, after the person stops changing the menu', async () => {
        const editor = running();

        editor.change();
        editor.change();
        editor.change();
        editor.time.advance(SAVE_AFTER_MS - 1);
        assert.deepEqual(editor.sent, [], 'nothing is sent while the person is still working');
        editor.time.advance(1);

        assert.deepEqual(editor.sent, [{ revision: DRAFT_REVISION, tree: 3 }]);
        assert.equal(standing(editor.state()), 'sending');
        await editor.answer({ kind: 'saved', revision: DRAFT_REVISION + 1, headers: [] });
        assert.equal(standing(editor.state()), 'saved');
        editor.time.advance(SAVE_AFTER_MS * 3);
        assert.equal(editor.sent.length, 1, 'nothing more is sent while nothing more changes');
    });

    it('says when it last saved, by the clock of the moment the save landed', async () => {
        const editor = running();

        editor.change();
        editor.time.advance(SAVE_AFTER_MS);
        await editor.answer({ kind: 'saved', revision: DRAFT_REVISION + 1, headers: [] });

        const state = editor.state();
        assert.deepEqual(
            state.status === 'ready' ? state.draft.standing : null,
            { kind: 'saved', at: editor.time.now(), asked: false },
        );
    });
});

describe('a change made while a save is on its way', () => {
    it('is carried by the next save, which waits for the one on its way', async () => {
        const editor = running();

        editor.change();
        editor.time.advance(SAVE_AFTER_MS);
        editor.change();
        editor.time.advance(SAVE_AFTER_MS);
        assert.equal(editor.sent.length, 1, 'one save is on its way at a time');

        await editor.answer({ kind: 'saved', revision: DRAFT_REVISION + 1, headers: [] });
        editor.time.advance(SAVE_AFTER_MS);

        assert.deepEqual(editor.sent, [
            { revision: DRAFT_REVISION, tree: 1 },
            { revision: DRAFT_REVISION + 1, tree: 2 },
        ], 'the second save names the revision the first one answered and carries the later change');
    });

    for (const [ended, end] of [
        ['refused', (editor: ReturnType<typeof running>) => editor.answer({ kind: 'refusedTree', path: 'kids[0].ident' })],
        ['failed', (editor: ReturnType<typeof running>) => editor.fail(new RequestError('network'))],
    ] as const) {
        it(`is saved without another change when that save is ${ended}`, async () => {
            const editor = running();

            editor.change();
            editor.time.advance(SAVE_AFTER_MS);
            editor.change();
            editor.time.advance(SAVE_AFTER_MS);
            await end(editor);
            editor.time.advance(SAVE_AFTER_MS);

            assert.deepEqual(editor.sent, [
                { revision: DRAFT_REVISION, tree: 1 },
                { revision: DRAFT_REVISION, tree: 2 },
            ]);
        });
    }
});

describe('a save the engine refused because what it carried is wrong', () => {
    const refusals: readonly (readonly [string, SaveAnswer])[] = [
        ['the tree', { kind: 'refusedTree', path: 'kids[0].kids[0].ident' }],
        ['the Design', { kind: 'refusedDesign', path: 'design.hl' }],
        ['the placement', { kind: 'refusedPlacement', path: 'placement.place' }],
    ];

    for (const [what, refusal] of refusals) {
        it(`for ${what} is tried again by the next change, against the revision that still stands`, async () => {
            const editor = running();

            editor.change();
            editor.time.advance(SAVE_AFTER_MS);
            await editor.answer(refusal);
            assert.equal(standing(editor.state()), refusal.kind);

            editor.change();
            editor.time.advance(SAVE_AFTER_MS);

            assert.deepEqual(editor.sent, [
                { revision: DRAFT_REVISION, tree: 1 },
                { revision: DRAFT_REVISION, tree: 2 },
            ]);
        });
    }
});

describe('the place of a tree the engine refused', () => {
    it('is named as the screen names it, in the tree that was sent', async () => {
        const editor = running();

        editor.change();
        editor.time.advance(SAVE_AFTER_MS);
        await editor.answer({ kind: 'refusedTree', path: 'kids[0].ident' });

        assert.deepEqual(draftOf(editor.state())?.standing, { kind: 'refusedTree', path: 'kids[0].ident of the menu at revision 1' });
    });
});

describe('a change of the Design or the placement', () => {
    it('is saved like a change of the tree, carried beside it', async () => {
        const editor = running();
        const design = withChoice(startingDesign(), 'trigger', 'click');
        const placement = withPlace(startingPlacement(), 'manual');

        editor.set({ type: 'designChanged', design });
        editor.set({ type: 'placementChanged', placement });
        editor.time.advance(SAVE_AFTER_MS);

        assert.deepEqual(editor.carried, [{ design, placement }]);
        await editor.answer({ kind: 'saved', revision: DRAFT_REVISION + 1, headers: [] });
        const state = editor.state();
        assert.equal(state.status === 'ready' ? unsaved(state.draft) : null, false, 'what it carried is saved');
    });
});

describe('a save refused because someone else saved the draft', () => {
    it('stops the saving, and no change of any kind starts it again', async () => {
        const editor = running();

        editor.change();
        editor.time.advance(SAVE_AFTER_MS);
        await editor.answer({ kind: 'stale' });
        assert.equal(standing(editor.state()), 'stale');

        editor.change();
        editor.change();
        editor.time.advance(SAVE_AFTER_MS * 10);

        assert.equal(editor.sent.length, 1, 'nothing is sent once the draft is someone else’s');
        assert.equal(editor.time.waiting(), 0, 'and nothing waits to be sent');
    });
});

describe('a save that failed as a request', () => {
    it('is reported, and the next change tries again', async () => {
        const editor = running();

        editor.change();
        editor.time.advance(SAVE_AFTER_MS);
        await editor.fail(new RequestError('network'));
        assert.equal(standing(editor.state()), 'failed');
        assert.equal(editor.reported.length, 1);

        editor.change();
        editor.time.advance(SAVE_AFTER_MS);

        assert.equal(editor.sent.length, 2);
    });

    it('is no fault to report when the admin may not change the menu after all', async () => {
        const editor = running();

        editor.change();
        editor.time.advance(SAVE_AFTER_MS);
        await editor.fail(new RequestError('forbidden'));

        assert.equal(standing(editor.state()), 'failed');
        assert.deepEqual(editor.reported, [], 'a refusal the server answered on purpose is no fault');
    });
});

describe('the island going away', () => {
    it('sends nothing more, however long it has waited', () => {
        const editor = running();

        editor.change();
        editor.autosave.cancel();
        editor.time.advance(SAVE_AFTER_MS * 10);

        assert.deepEqual(editor.sent, []);
    });
});
