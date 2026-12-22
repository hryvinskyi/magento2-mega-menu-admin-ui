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
import { readOf } from '../../test/draft-fixtures.ts';
import type { Conversion } from '../domain/conversion.ts';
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
    let state: EditorState = open ?? editorReducer(openEditor(), readOf(bar));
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
        ['a field of a part cleared', { kind: 'clearField', partId: 'i_bags', field: 't' }, ['i_bags', 'i_sale']],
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

/** The part the screen has chosen; null when none. */
function chosenIn(state: EditorState): string | null {
    assert.equal(state.status, 'ready');

    return state.status === 'ready' ? state.draft.selected : null;
}

describe('a part added', () => {
    it('is the part chosen on the screen, wherever it was put, so its settings open', () => {
        const editor = editing();

        editor.edit({ kind: 'add', insertion: { kind: 'item', parentId: null, index: 1, values: {} } });

        assert.deepEqual(barOf(editor.state()), ['i_bags', 'p1', 'i_sale']);
        assert.equal(chosenIn(editor.state()), 'p1');
    });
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

/** What the screen says of the last change that took something apart; nothing when it has nothing to say. */
const convertedOf = (state: EditorState): Conversion | null =>
    (state.status === 'ready' ? state.draft.converted?.made ?? null : null);

/** Takes the last such change back, as the strip above the menu does. */
function undo(editor: Editing): void {
    const state = editor.state();
    assert.ok(state.status === 'ready' && state.draft.converted !== undefined);
    editor.edit({ kind: 'undoConversion', previous: state.draft.converted.previous });
}

describe('a change that takes something apart', () => {
    const HOLDING = [
        { id: 'i_bags', k: 'item', link: { k: 'cat', id: 8 }, sub: 'mega', kids: [{ id: 'c1', k: 'col', w: 12, kids: [] }] },
        { id: 'g', k: 'cats', root: { k: 'root' } },
    ];
    const open = (): Editing => editing(editorReducer(openEditor(), readOf(treeOf(storedTree(HOLDING)))));
    const NEW_ITEM = { kind: 'item', values: { link: { k: 'cat', id: 9 }, sub: 'none' }, parts: [] };
    const changes: readonly (readonly [string, TreeEdit, Conversion['kind']])[] = [
        ['a submenu that cannot hold what the item held', { kind: 'submenu', partId: 'i_bags', choice: { values: { sub: 'none' }, start: [] } }, 'takenOut'],
        ['an item deleted with what it held', { kind: 'remove', partId: 'i_bags' }, 'deleted'],
        ['a group turned into items', { kind: 'expand', partId: 'g', items: [NEW_ITEM, NEW_ITEM] }, 'items'],
        ['a group turned into links', { kind: 'replace', partId: 'g', part: { ...NEW_ITEM, kind: 'item' } }, 'links'],
    ];
    for (const [what, edit, kind] of changes) {
        it(`is one step back until the menu changes again: ${what}`, () => {
            const editor = open();
            const before = barOf(editor.state());

            editor.edit(edit);
            assert.equal(convertedOf(editor.state())?.kind, kind);
            undo(editor);

            const state = editor.state();
            assert.deepEqual(barOf(state), before);
            assert.equal(state.status === 'ready' ? state.draft.tree.parts[0]?.children.length : 0, 1);
            assert.equal(convertedOf(state), null);
            assert.equal(editor.asked(), 2);
        });
    }

    it('names the parts that left, and is said no more once it is dismissed', () => {
        const editor = open();
        editor.edit({ kind: 'submenu', partId: 'i_bags', choice: { values: { sub: 'none' }, start: [] } });

        const made = convertedOf(editor.state());
        assert.deepEqual(made?.kind === 'takenOut' ? made.parts.map((part) => part.id) : [], ['c1']);
        assert.equal(convertedOf(editorReducer(editor.state(), { type: 'conversionDismissed' })), null);
    });

    it('has nothing to say of a submenu under which nothing was lost', () => {
        const editor = editing();
        editor.edit({ kind: 'submenu', partId: 'i_bags', choice: { values: { sub: 'drop' }, start: [] } });

        assert.equal(convertedOf(editor.state()), null);
        assert.equal(editor.asked(), 1);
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
