/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Everything the editor may do to a menu's tree: add a part, drag one somewhere else, copy one, take one out, set one
 * field of one part. Each answers another tree or a refusal with its code, and leaves the tree it was given as it was.
 *
 * Two rules hold over all five:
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
import { placeInside, placeUnder, standingRefusal, submenuUnder, subtreeRefusal } from './containment.ts';
import { fieldOf, partKind, type Descriptions, type KindDescription } from './kind-descriptions.ts';
import { createPart } from './new-part.ts';
import { mintedId } from './part-ids.ts';
import { sameStored, withField, type StoredObject, type StoredValue } from './stored-values.ts';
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

/** Add a part of a kind where the kinds allow it. */
export function insertPart(tree: Tree, descriptions: Descriptions, insertion: Insertion): Change {
    const under = placeUnder(descriptions, tree.parts, insertion.parentId);
    if (!under.ok) {
        return refused(under.refusal);
    }
    const created = createPart(descriptions, insertion.kind, insertion.values, tree.nextId);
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

/** A part and everything inside it under identifiers minted from `counter`, and the counter left after them. */
function copyOf(part: Part, counter: number): { readonly part: Part; readonly nextId: number } {
    const children: Part[] = [];
    let next = counter + 1;
    for (const child of part.children) {
        const copied = copyOf(child, next);
        children.push(copied.part);
        next = copied.nextId;
    }

    return { part: { ...part, id: mintedId(counter), children }, nextId: next };
}

/**
 * Put a copy of a part next to it, holding everything it holds.
 *
 * The copy and everything inside it are minted identifiers of their own: the part copied from keeps its, so the
 * display rules and campaign changes that address it keep addressing it and not the copy.
 */
export function duplicatePart(tree: Tree, partId: string): Change {
    const located = locate(tree.parts, partId);
    if (located === null) {
        return refused({ code: 'no-such-part', partId });
    }
    const copied = copyOf(located.part, tree.nextId);

    return changed({
        ...tree,
        parts: insertInto(tree.parts, located.parentId, located.index + 1, copied.part),
        revision: tree.revision + 1,
        nextId: copied.nextId,
    });
}

/** Take a part out of the tree, with everything inside it. */
export function removePart(tree: Tree, partId: string): Change {
    if (locate(tree.parts, partId) === null) {
        return refused({ code: 'no-such-part', partId });
    }

    return changed({ ...tree, parts: withoutPart(tree.parts, partId), revision: tree.revision + 1 });
}

/** A part whose submenu field was set: what it holds follows the shape its field now names. */
function withSubmenu(
    tree: Tree,
    descriptions: Descriptions,
    located: Located,
    kind: KindDescription,
    values: StoredObject
): Change {
    const under = placeUnder(descriptions, tree.parts, located.parentId);
    if (!under.ok) {
        return refused(under.refusal);
    }
    const part: Part = { ...located.part, values };
    const standing = standingRefusal(descriptions, part, under.place, under.depth);
    if (standing !== null) {
        return refused(standing);
    }
    const inside = placeInside(descriptions, part.kind, values);
    if (part.children.length > 0) {
        if (inside === null) {
            return refused({ code: 'inside-has-nowhere-to-stand', partId: part.id, kind: part.kind });
        }
        for (const child of part.children) {
            const refusal = subtreeRefusal(descriptions, child, inside, under.depth + 1);
            if (refusal !== null) {
                return refused(refusal);
            }
        }

        return changed({
            ...tree,
            parts: replacePart(tree.parts, { ...part, listsChildren: true }),
            revision: tree.revision + 1,
        });
    }
    const children: Part[] = [];
    let counter = tree.nextId;
    for (const code of submenuUnder(descriptions, kind, values)?.startingChildren ?? []) {
        const created = createPart(descriptions, code, {}, counter);
        if (!created.ok) {
            return refused(created.refusal);
        }
        children.push(created.part);
        counter = created.nextId;
    }

    return changed({
        ...tree,
        parts: replacePart(tree.parts, { ...part, children, listsChildren: inside !== null }),
        revision: tree.revision + 1,
        nextId: counter,
    });
}

/** Set one field of one part, to a field its kind describes and no other. */
export function setPartField(tree: Tree, descriptions: Descriptions, change: FieldChange): Change {
    const located = locate(tree.parts, change.partId);
    if (located === null) {
        return refused({ code: 'no-such-part', partId: change.partId });
    }
    const part = located.part;
    const kind = partKind(descriptions, part.kind);
    if (kind === null) {
        return refused({ code: 'kind-not-described', kind: part.kind });
    }
    if (fieldOf(kind, change.field) === null) {
        return refused({ code: 'field-not-described', kind: part.kind, field: change.field });
    }
    const held = part.values[change.field];
    if (held !== undefined && sameStored(held, change.value)) {
        return changed(tree);
    }
    const values = withField(part.values, change.field, change.value);
    if (change.field === kind.submenuField) {
        return withSubmenu(tree, descriptions, located, kind, values);
    }

    return changed({
        ...tree,
        parts: replacePart(tree.parts, { ...part, values }),
        revision: tree.revision + 1,
    });
}
