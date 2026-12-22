/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the screen remembers of a save so that it can say it: a save the person asked for is told apart from one the
 * screen sent by itself, because only the first is answered with a line; that line goes with the next change, and a
 * line about the saving goes when the person dismisses it.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DRAFT_REVISION, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { readOf, savedOf } from '../../test/draft-fixtures.ts';
import { fakeTime } from '../../test/fake-time.ts';
import type { Tree } from '../domain/tree.ts';
import { createAutosave, SAVE_AFTER_MS } from './autosave.ts';
import { draftOf, editorReducer, openEditor, type EditorEvent, type EditorState, type SaveStanding } from './editor-state.ts';
import type { SaveAnswer } from './ports.ts';

const bar = (): Tree => treeOf(storedBar());

/** An editor with a changed draft on its screen whose saves the server accepts at once. */
function saving(): { readonly standing: () => SaveStanding | null; readonly autosave: ReturnType<typeof createAutosave>; readonly time: ReturnType<typeof fakeTime> } {
    const time = fakeTime();
    let state: EditorState = editorReducer(editorReducer(openEditor(), readOf(bar())), { type: 'changed', tree: { ...bar(), revision: 3 } });
    const dispatch = (event: EditorEvent): void => {
        state = editorReducer(state, event);
    };
    const autosave = createAutosave({
        saving: { save: (): Promise<SaveAnswer> => Promise.resolve({ kind: 'saved', revision: DRAFT_REVISION + 1, headers: [] }) },
        timers: time.timers,
        clock: time.clock,
        dispatch,
        state: (): EditorState => state,
        report: (): void => undefined,
        whereIs: (path: string): string => path,
    });

    return { standing: (): SaveStanding | null => draftOf(state)?.standing ?? null, autosave, time };
}

const settled = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
};

describe('a save as it lands', () => {
    it('is one the person asked for when they asked to save now', async () => {
        const screen = saving();

        screen.autosave.saveNow();
        await settled();

        assert.deepEqual(screen.standing(), { kind: 'saved', at: screen.time.now(), asked: true });
    });

    it('is one nobody asked for when the screen sent it after its wait', async () => {
        const screen = saving();

        screen.autosave.changed();
        screen.time.advance(SAVE_AFTER_MS);
        await settled();

        assert.deepEqual(screen.standing(), { kind: 'saved', at: screen.time.now(), asked: false });
    });
});

describe('what the screen says of the saving', () => {
    const after = (...events: readonly EditorEvent[]): SaveStanding | null =>
        draftOf(events.reduce<EditorState>((state, event) => editorReducer(state, event), openEditor()))?.standing ?? null;
    const asked = (): EditorEvent => ({ ...savedOf(DRAFT_REVISION + 1, 3, 1_000), asked: true });
    const change = (): EditorEvent => ({ type: 'changed', tree: { ...bar(), revision: 4 } });

    it('goes quiet about a save the person asked for once they change the menu again', () => {
        assert.deepEqual(after(readOf(bar()), asked(), change()), { kind: 'saved', at: 1_000, asked: false });
    });

    it('goes quiet about a save the person asked for once they dismiss it', () => {
        assert.deepEqual(after(readOf(bar()), asked(), { type: 'saveNoticeDismissed' }), { kind: 'saved', at: 1_000, asked: false });
    });

    it('says nothing more of a failed save once the person dismisses it', () => {
        assert.deepEqual(
            after(readOf(bar()), change(), { type: 'saveFailed', failure: { kind: 'network', reason: null } }, { type: 'saveNoticeDismissed' }),
            { kind: 'fresh' },
        );
    });
});
