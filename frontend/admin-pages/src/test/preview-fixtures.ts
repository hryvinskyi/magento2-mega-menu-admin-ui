/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The draft on the screen as the preview's tests need it: read, then changed and saved the way the editor's own
 * reducer does it, so a test holds the same state a person's work leaves.
 */
import assert from 'node:assert/strict';
import { DRAFT_REVISION, storedBar } from './editor-document-fixtures.ts';
import { treeOf } from './editor-fixtures.ts';
import {
    draftOf,
    editorReducer,
    openEditor,
    type DraftOnScreen,
    type EditorEvent,
    type EditorState,
} from '../editor/application/editor-state.ts';

/** The moment every save of these fixtures landed. */
export const SAVED_AT = 1_767_225_600_000;

/** The draft on the screen after `events`, starting from the one that was read. */
export function drafted(...events: readonly EditorEvent[]): DraftOnScreen {
    const all: readonly EditorEvent[] = [{ type: 'read', tree: treeOf(storedBar()), revision: DRAFT_REVISION }, ...events];
    const draft = draftOf(all.reduce<EditorState>((state, event) => editorReducer(state, event), openEditor()));
    assert.ok(draft !== null, 'a draft is on the screen');

    return draft;
}

/** The person changed the tree, which advanced its own counter to `revision`. */
export const changed = (revision: number): EditorEvent => ({ type: 'changed', tree: { ...treeOf(storedBar()), revision } });

/** A save of the tree at `savedTree` was accepted, and the next save must name `revision`. */
export const saved = (revision: number, savedTree: number): EditorEvent =>
    ({ type: 'saved', revision, savedTree, at: SAVED_AT });
