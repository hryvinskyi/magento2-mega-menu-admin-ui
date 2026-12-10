/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Every change the screen makes to the menu goes one way: through the kinds' own rules, onto the screen, and then to
 * the saving. What the kinds refuse is said instead of done, and a change that changes nothing is saved not at all.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { DRAFT_REVISION } from '../../test/editor-document-fixtures.ts';
import type { Tree } from '../domain/tree.ts';
import type { Autosave } from './autosave.ts';
import { editorReducer, openEditor, type EditorEvent, type EditorState } from './editor-state.ts';
import { editDraft, type TreeEdit } from './tree-edits.ts';

const BAR = [
    { id: 'i_bags', k: 'item', t: { '*': 'Bags' }, link: { k: 'none' }, sub: 'none' },
    { id: 'i_sale', k: 'item', t: { '*': 'Sale' }, link: { k: 'none' }, sub: 'none' },
];

interface Editing {
    state(): EditorState;
    /** How many times the saving was asked to save. */
    asked(): number;
    edit(edit: TreeEdit): void;
}

/** An editor with the bar on its screen and a saving that only counts what it was asked. */
function editing(open: EditorState | null = null): Editing {
    const bar: Tree = treeOf(storedTree(BAR));
    let state: EditorState = open ?? editorReducer(openEditor(), { type: 'read', tree: bar, revision: DRAFT_REVISION });
    let asked = 0;
    const autosave: Autosave = {
        changed: (): void => {
            asked += 1;
        },
        saveNow: (): void => undefined,
        cancel: (): void => undefined,
    };

    return {
        state: (): EditorState => state,
        asked: (): number => asked,
        edit: (edit: TreeEdit): void => editDraft(
            {
                descriptions: editorDescriptions(),
                dispatch: (event: EditorEvent): void => {
                    state = editorReducer(state, event);
                },
                state: (): EditorState => state,
                autosave,
            },
            edit,
        ),
    };
}

/** The identifiers of the bar on the screen. */
function barOf(state: EditorState): readonly string[] {
    assert.equal(state.status, 'ready');

    return state.status === 'ready' ? state.draft.tree.parts.map((part) => part.id) : [];
}

describe('a change the kinds allow', () => {
    const allowed: readonly (readonly [string, TreeEdit, readonly string[]])[] = [
        ['a part dragged above another', { kind: 'move', move: { partId: 'i_sale', parentId: null, index: 0 } }, ['i_sale', 'i_bags']],
        ['a part taken out', { kind: 'remove', partId: 'i_bags' }, ['i_sale']],
        [
            'a part added',
            { kind: 'add', insertion: { kind: 'item', parentId: null, index: 2, values: {} } },
            ['i_bags', 'i_sale', 'p1'],
        ],
        [
            'a field of a part set',
            { kind: 'setField', change: { partId: 'i_bags', field: 't', value: { '*': 'Luggage' } } },
            ['i_bags', 'i_sale'],
        ],
    ];

    for (const [what, edit, bar] of allowed) {
        it(`puts ${what} on the screen and asks for a save`, () => {
            const editor = editing();

            editor.edit(edit);

            assert.deepEqual(barOf(editor.state()), bar);
            assert.equal(editor.asked(), 1);
        });
    }
});

describe('a change the kinds refuse', () => {
    it('leaves the menu as it was, says why, and asks for no save', () => {
        const editor = editing();

        editor.edit({ kind: 'add', insertion: { kind: 'links', parentId: null, index: 0, values: {} } });

        const state = editor.state();
        assert.deepEqual(barOf(state), ['i_bags', 'i_sale']);
        assert.deepEqual(
            state.status === 'ready' ? state.draft.refusal?.code : null,
            'kind-may-not-stand-here',
        );
        assert.equal(editor.asked(), 0);
    });
});

describe('a change that changes nothing', () => {
    it('asks for no save, so a part dropped back where it stood writes no draft', () => {
        const editor = editing();

        editor.edit({ kind: 'move', move: { partId: 'i_bags', parentId: null, index: 0 } });

        assert.deepEqual(barOf(editor.state()), ['i_bags', 'i_sale']);
        assert.equal(editor.asked(), 0);
    });
});

describe('a change asked for while no menu is on the screen', () => {
    it('does nothing at all', () => {
        const editor = editing(openEditor());

        editor.edit({ kind: 'remove', partId: 'i_bags' });

        assert.deepEqual(editor.state(), { status: 'loading' });
        assert.equal(editor.asked(), 0);
    });
});
