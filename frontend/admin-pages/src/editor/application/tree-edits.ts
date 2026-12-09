/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Every change the screen makes to the menu, as one thing with six shapes, and the one way it is made: through the
 * kinds' own rules, onto the screen, and then to the saving.
 *
 * Whatever the screen offers — a drag, a part added, a part copied, a part taken out, a field typed, a part put in
 * the place of another — it hands over one of these,
 * so the refusal of a kind is said in one place and the saving is asked for in one place. A change the kinds refuse
 * changes nothing, and a change that leaves the menu as it was asks for no save: a part dropped back where it stood
 * writes no draft.
 */
import { replaceWithPart, type NewPart } from '../domain/category-group.ts';
import {
    duplicatePart,
    insertPart,
    movePart,
    removePart,
    setPartField,
    type FieldChange,
    type Insertion,
    type Move,
} from '../domain/tree-moves.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import type { Change } from '../domain/tree-changes.ts';
import type { Tree } from '../domain/tree.ts';
import type { Autosave } from './autosave.ts';
import { draftOf, type EditorEvent, type EditorState } from './editor-state.ts';

interface Edits {
    add: { readonly insertion: Insertion };
    move: { readonly move: Move };
    /** A part copied next to itself, with everything it holds, under identifiers of its own. */
    duplicate: { readonly partId: string };
    remove: { readonly partId: string };
    setField: { readonly change: FieldChange };
    /** A part the server worked out put in the place of another, which keeps its identifier. */
    replace: { readonly partId: string; readonly part: NewPart };
}

export type TreeEditKind = keyof Edits;

/** One change to the menu's tree, of the six the model allows. */
export type TreeEdit<K extends TreeEditKind = TreeEditKind> = { [P in K]: { readonly kind: P } & Edits[P] }[K];

const edits: {
    readonly [K in TreeEditKind]: (tree: Tree, descriptions: Descriptions, edit: TreeEdit<K>) => Change;
} = {
    add: (tree, descriptions, edit) => insertPart(tree, descriptions, edit.insertion),
    move: (tree, descriptions, edit) => movePart(tree, descriptions, edit.move),
    duplicate: (tree, _descriptions, edit) => duplicatePart(tree, edit.partId),
    remove: (tree, _descriptions, edit) => removePart(tree, edit.partId),
    setField: (tree, descriptions, edit) => setPartField(tree, descriptions, edit.change),
    replace: (tree, descriptions, edit) => replaceWithPart(tree, descriptions, edit.partId, edit.part),
};

/** The tree `edit` makes of `tree`, or why the kinds refuse it. */
export const applyEdit = <K extends TreeEditKind>(
    tree: Tree,
    descriptions: Descriptions,
    edit: TreeEdit<K>
): Change => edits[edit.kind](tree, descriptions, edit);

export interface EditDeps {
    readonly descriptions: Descriptions;
    readonly dispatch: (event: EditorEvent) => void;
    readonly state: () => EditorState;
    readonly autosave: Autosave;
}

/** Makes one change to the draft on the screen, and asks for a save when the change changed something. */
export function editDraft<K extends TreeEditKind>(deps: EditDeps, edit: TreeEdit<K>): void {
    const draft = draftOf(deps.state());
    if (draft === null) {
        return;
    }
    const change = applyEdit(draft.tree, deps.descriptions, edit);
    if (!change.ok) {
        deps.dispatch({ type: 'changeRefused', refusal: change.refusal });

        return;
    }
    if (change.tree === draft.tree) {
        return;
    }
    deps.dispatch({ type: 'changed', tree: change.tree });
    deps.autosave.changed();
}
