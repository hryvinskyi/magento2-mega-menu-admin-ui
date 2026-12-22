/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Everything the editor may do to a menu's tree: add a part, drag one somewhere else, copy one, take one out, set one
 * field of one part or take one out of it. Each answers another tree or a refusal with its code, and leaves the tree
 * it was given as it was.
 *
 * Two rules hold over all six:
 *
 * - a part keeps its identifier and everything inside it, wherever it goes, because a display rule and a campaign's
 *   change address a part by that identifier;
 * - only the one field a person edited is written. Every other field of the part — the ones no form of this screen
 *   draws included — is carried, so the draft that is saved holds what arrived in it.
 *
 * Setting the field that names what opens under a part is the one change that reaches further than the field: a part
 * that holds nothing is given what the new shape starts out holding, and a part that holds something keeps it, unless
 * what it holds could not stand in the new shape — which is a refusal, so that nothing a person built is dropped
 * without being asked.
 */
import { categoryLedTo, leftOutOfRest } from './category-group.ts';
import { placeUnder, subtreeRefusal } from './containment.ts';
import { fieldOf, partKind, type Descriptions, type KindDescription } from './kind-descriptions.ts';
import { createPart } from './new-part.ts';
import { following, mintedId, type NextId } from './part-ids.ts';
import { leadingReferenceOf, titledAs } from './part-title.ts';
import { sameStored, withField, type StoredObject, type StoredValue } from './stored-values.ts';
import { submenuChoice, switchSubmenu } from './submenu-switch.ts';
import { changed, refused, type Change } from './tree-changes.ts';
import {
    insertInto,
    locate,
    replacePart,
    sameOrder,
    subtreeIds,
    withoutPart,
    type Located,
    type Part,
    type Tree,
} from './tree.ts';

/** A part of `kind` to add, with the fields the screen gives it, at `index` of what `parentId` holds. */
export interface Insertion {
    readonly kind: string;
    readonly parentId: string | null;
    readonly index: number;
    readonly values: StoredObject;
}

/** A part to put at `index` of what `parentId` holds; the bar when that is null. */
export interface Move {
    readonly partId: string;
    readonly parentId: string | null;
    readonly index: number;
}

/** One field of one part to set. */
export interface FieldChange {
    readonly partId: string;
    readonly field: string;
    readonly value: StoredValue;
}

/** One field of one part to take out, so that the part holds nothing in it. */
export interface FieldClearing {
    readonly partId: string;
    readonly field: string;
}

/** The part a field of it is to change in, with its kind; or the refusal when the kinds do not describe that field. */
type DescribedField =
    | { readonly ok: true; readonly located: Located; readonly kind: KindDescription }
    | { readonly ok: false; readonly refusal: Change };

function describedField(tree: Tree, descriptions: Descriptions, partId: string, field: string): DescribedField {
    const located = locate(tree.parts, partId);
    if (located === null) {
        return { ok: false, refusal: refused({ code: 'no-such-part', partId }) };
    }
    const kind = partKind(descriptions, located.part.kind);
    if (kind === null) {
        return { ok: false, refusal: refused({ code: 'kind-not-described', kind: located.part.kind }) };
    }
    if (fieldOf(kind, field) === null) {
        return { ok: false, refusal: refused({ code: 'field-not-described', kind: located.part.kind, field }) };
    }

    return { ok: true, located, kind };
}

/** Add a part of a kind where the kinds allow it. */
export function insertPart(tree: Tree, descriptions: Descriptions, insertion: Insertion): Change {
    const under = placeUnder(descriptions, tree.parts, insertion.parentId);
    if (!under.ok) {
        return refused(under.refusal);
    }
    const created = createPart(descriptions, insertion.kind, insertion.values, tree.nextId, under.place);
    if (!created.ok) {
        return refused(created.refusal);
    }
    const standing = subtreeRefusal(descriptions, created.part, under.place, under.depth);
    if (standing !== null) {
        return refused(standing);
    }

    return changed({
        ...tree,
        parts: insertInto(tree.parts, insertion.parentId, insertion.index, created.part),
        revision: tree.revision + 1,
        nextId: created.nextId,
    });
}

/** Put a part somewhere else, if the kinds allow it to stand there with everything it holds. */
export function movePart(tree: Tree, descriptions: Descriptions, move: Move): Change {
    const located = locate(tree.parts, move.partId);
    if (located === null) {
        return refused({ code: 'no-such-part', partId: move.partId });
    }
    if (move.parentId !== null && subtreeIds(located.part).includes(move.parentId)) {
        return refused({ code: 'part-inside-itself', partId: move.partId });
    }
    const under = placeUnder(descriptions, tree.parts, move.parentId);
    if (!under.ok) {
        return refused(under.refusal);
    }
    const standing = subtreeRefusal(descriptions, located.part, under.place, under.depth);
    if (standing !== null) {
        return refused(standing);
    }
    const parts = insertInto(withoutPart(tree.parts, move.partId), move.parentId, move.index, located.part);

    return sameOrder(tree.parts, parts) ? changed(tree) : changed({ ...tree, parts, revision: tree.revision + 1 });
}

/** A part and everything inside it under identifiers minted from `from`, and what the next one is minted from. */
function copyOf(part: Part, from: NextId): { readonly part: Part; readonly nextId: NextId } {
    const children: Part[] = [];
    let next = following(from);
    for (const child of part.children) {
        const copied = copyOf(child, next);
        children.push(copied.part);
        next = copied.nextId;
    }

    return { part: { ...part, id: mintedId(from), children }, nextId: next };
}

/**
 * Put a copy of a part next to it, holding everything it holds, under `title` for every store view when one is given.
 *
 * The copy and everything inside it are minted identifiers of their own: the part copied from keeps its, so the
 * display rules and campaign changes that address it keep addressing it and not the copy.
 */
export function duplicatePart(tree: Tree, descriptions: Descriptions, partId: string, title: string | null): Change {
    const located = locate(tree.parts, partId);
    if (located === null) {
        return refused({ code: 'no-such-part', partId });
    }
    const original = title === null ? located.part : titledAs(descriptions, located.part, title);
    const copied = copyOf(original, tree.nextId);

    return changed({
        ...tree,
        parts: insertInto(tree.parts, located.parentId, located.index + 1, copied.part),
        revision: tree.revision + 1,
        nextId: copied.nextId,
    });
}

/**
 * Take a part out of the tree, with everything inside it. An item of the bar that led to a category takes that
 * category out with it, so the bar does not get it back from a group of the categories added later.
 */
export function removePart(tree: Tree, descriptions: Descriptions, partId: string): Change {
    const located = locate(tree.parts, partId);
    if (located === null) {
        return refused({ code: 'no-such-part', partId });
    }
    const left = withoutPart(tree.parts, partId);
    const category = located.parentId === null ? categoryLedTo(leadingReferenceOf(descriptions, located.part)) : null;

    return changed({
        ...tree,
        parts: category === null ? left : leftOutOfRest(left, category),
        revision: tree.revision + 1,
    });
}

/**
 * Set one field of one part, to a field its kind describes and no other. The field that names the submenu is changed
 * as a submenu is, with what the part holds following it.
 */
export function setPartField(tree: Tree, descriptions: Descriptions, change: FieldChange): Change {
    const described = describedField(tree, descriptions, change.partId, change.field);
    if (!described.ok) {
        return described.refusal;
    }
    const { located, kind } = described;
    const part = located.part;
    const held = part.values[change.field];
    if (held !== undefined && sameStored(held, change.value)) {
        return changed(tree);
    }
    if (change.field === kind.submenuField && typeof change.value === 'string') {
        return switchSubmenu(tree, descriptions, part.id, submenuChoice(descriptions, null, tree.parts, part, change.value));
    }

    return changed({
        ...tree,
        parts: replacePart(tree.parts, { ...part, values: withField(part.values, change.field, change.value) }),
        revision: tree.revision + 1,
    });
}

/** Take one field out of one part, a field its kind describes and no other; a part without it stays as it is. */
export function clearPartField(tree: Tree, descriptions: Descriptions, clearing: FieldClearing): Change {
    const described = describedField(tree, descriptions, clearing.partId, clearing.field);
    if (!described.ok) {
        return described.refusal;
    }
    const part = described.located.part;
    if (part.values[clearing.field] === undefined) {
        return changed(tree);
    }
    const values = Object.fromEntries(Object.entries(part.values).filter(([field]) => field !== clearing.field));

    return changed({
        ...tree,
        parts: replacePart(tree.parts, { ...part, values }),
        revision: tree.revision + 1,
    });
}
