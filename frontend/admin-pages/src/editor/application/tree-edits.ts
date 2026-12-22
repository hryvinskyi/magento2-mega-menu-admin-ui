/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Every change the screen makes to the menu, as one thing with a shape for each kind of change, and the one way it is made: through the
 * kinds' own rules, onto the screen, and then to the saving.
 *
 * Whatever the screen offers — a drag, a part added, a part copied, a part taken out, a field typed, a part put in
 * the place of another — it hands over one of these,
 * so the refusal of a kind is said in one place and the saving is asked for in one place. A change the kinds refuse
 * changes nothing, and a change that leaves the menu as it was asks for no save: a part dropped back where it stood
 * writes no draft.
 */
import { categoriesForgotten, expandGroup, replaceWithPart } from '../domain/category-group.ts';
import type { Conversion } from '../domain/conversion.ts';
import {
    duplicatePart,
    insertPart,
    movePart,
    clearPartField,
    removePart,
    setPartField,
    type FieldChange,
    type FieldClearing,
    type Insertion,
    type Move,
} from '../domain/tree-moves.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import { setPartDesign, type DesignChange } from '../domain/part-design.ts';
import type { NewPart } from '../domain/part-shape.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import { switchSubmenu, takenOut, type SubmenuChoice } from '../domain/submenu-switch.ts';
import { changed, type Change } from '../domain/tree-changes.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';
import type { Autosave } from './autosave.ts';
import { draftOf, type EditorEvent, type EditorState } from './editor-state.ts';

interface Edits {
    add: { readonly insertion: Insertion; readonly stay?: boolean };
    move: { readonly move: Move };
    /**
     * A part copied next to itself, with everything it holds, under identifiers of its own; `title` is the copy's
     * for every store view, null when it keeps the one it was copied with.
     */
    duplicate: { readonly partId: string; readonly title: string | null };
    remove: { readonly partId: string };
    setField: { readonly change: FieldChange };
    /** Another submenu for an item, which keeps what that one can hold of what the item held. */
    submenu: { readonly partId: string; readonly choice: SubmenuChoice };
    /** A field taken out of a part, which then holds nothing in it. */
    clearField: FieldClearing;
    expand: { readonly partId: string; readonly items: readonly NewPart[] };
    undoConversion: { readonly previous: Tree };
    fields: { readonly partId: string; readonly values: StoredObject };
    /** A part put in the place of another, which keeps its identifier. */
    replace: { readonly partId: string; readonly part: NewPart };
    /** The own design of a part set whole, with the highlight beside it when the choice moves both. */
    design: { readonly change: DesignChange };
}

export type TreeEditKind = keyof Edits;

/** One change to the menu's tree, of the kinds the model allows. */
export type TreeEdit<K extends TreeEditKind = TreeEditKind> = { [P in K]: { readonly kind: P } & Edits[P] }[K];

const edits: {
    readonly [K in TreeEditKind]: (tree: Tree, descriptions: Descriptions, edit: TreeEdit<K>) => Change;
} = {
    add: (tree, descriptions, edit) => insertPart(tree, descriptions, edit.insertion),
    move: (tree, descriptions, edit) => movePart(tree, descriptions, edit.move),
    duplicate: (tree, descriptions, edit) => duplicatePart(tree, descriptions, edit.partId, edit.title),
    remove: (tree, descriptions, edit) => removePart(tree, descriptions, edit.partId),
    setField: (tree, descriptions, edit) => setPartField(tree, descriptions, edit.change),
    submenu: (tree, descriptions, edit) => switchSubmenu(tree, descriptions, edit.partId, edit.choice),
    clearField: (tree, descriptions, edit) => clearPartField(tree, descriptions, edit),
    expand: (tree, descriptions, edit) => expandGroup(tree, descriptions, edit.partId, edit.items),
    undoConversion: (tree, _descriptions, edit) =>
        changed({ ...tree, parts: edit.previous.parts, revision: tree.revision + 1 }),
    fields: (tree, descriptions, edit) => {
        let next = tree;
        for (const [field, value] of Object.entries(edit.values)) {
            const change = setPartField(next, descriptions, { partId: edit.partId, field, value });
            if (!change.ok) {
                return change;
            }
            next = change.tree;
        }

        return changed(next === tree ? tree : { ...next, revision: tree.revision + 1 });
    },
    replace: (tree, descriptions, edit) => replaceWithPart(tree, descriptions, edit.partId, edit.part),
    design: (tree, descriptions, edit) => setPartDesign(tree, descriptions, edit.change),
};

/** The tree `edit` makes of `tree`, or why the kinds refuse it. */
export const applyEdit = <K extends TreeEditKind>(
    tree: Tree,
    descriptions: Descriptions,
    edit: TreeEdit<K>
): Change => edits[edit.kind](tree, descriptions, edit);

/** What an edit that takes something apart did, by its kind; an edit left out here takes nothing apart. */
const conversions: {
    readonly [K in TreeEditKind]?: (edit: TreeEdit<K>, before: Tree, after: Tree) => Conversion | null;
} = {
    remove: (edit, before) => {
        const part = locate(before.parts, edit.partId)?.part;

        return part ? { kind: 'deleted', part } : null;
    },
    submenu: (edit, before, after) => {
        const parts = takenOut(before, after, edit.partId);

        return parts.length === 0 ? null : { kind: 'takenOut', partId: edit.partId, parts };
    },
    fields: (edit, before, after) => {
        const count = categoriesForgotten(before, after, edit.partId);

        return count === 0 ? null : { kind: 'settings', count };
    },
    replace: (edit) => ({ kind: 'links', count: edit.part.parts.length }),
    expand: (edit) => ({ kind: 'items', count: edit.items.length }),
};

const conversionOf = <K extends TreeEditKind>(edit: TreeEdit<K>, before: Tree, after: Tree): Conversion | null =>
    conversions[edit.kind]?.(edit, before, after) ?? null;

export interface EditDeps {
    readonly descriptions: Descriptions;
    readonly dispatch: (event: EditorEvent) => void;
    readonly state: () => EditorState;
    readonly autosave: Autosave;
}

/** Makes one change to the draft on the screen, and asks for a save when the change changed something. */
export function editDraft(deps: EditDeps, edit: TreeEdit): void {
    const draft = draftOf(deps.state());
    if (draft === null) {
        return;
    }
    if (edit.kind === 'undoConversion' && draft.converted?.previous !== edit.previous) {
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
    const conversion = conversionOf(edit, draft.tree, change.tree);
    deps.dispatch({ type: 'changed', tree: change.tree, ...(conversion === null ? {} : { conversion }) });
    if (edit.kind === 'expand') {
        deps.dispatch({ type: 'selected', partId: null });
    }
    if (edit.kind === 'add' && !edit.stay) {
        const added = partAt(change.tree.parts, edit.insertion.parentId, edit.insertion.index);
        if (added !== null) {
            deps.dispatch({ type: 'selected', partId: added.id });
        }
    }
    deps.autosave.changed();
}

/** The part standing at `index` of what `parentId` holds, the bar when that is null. */
function partAt(parts: readonly Part[], parentId: string | null, index: number): Part | null {
    const held = parentId === null ? parts : locate(parts, parentId)?.part.children;

    return held?.[index] ?? null;
}
