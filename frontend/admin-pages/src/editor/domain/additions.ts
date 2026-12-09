/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Adding something to a menu: the ways the kinds allow a thing to be added, where each way puts it, and whether the
 * menu already leads to it.
 *
 * Nothing here knows what a category or a page is. A kind of part that leads by a reference says so in its own
 * description — one reference field it cannot stand without — and which kinds of reference that field accepts; so a
 * category becomes an item of the bar, a group of its subcategories, or a link inside a block, and a kind another
 * module brings is added the same way without a line of this file changing.
 *
 * Everything is added into one place: at the end of what the part being added into holds, or at the end of the bar
 * when no part is being added into. That place is the one a person asked for, so nothing is carried elsewhere to
 * make it fit — a kind the model refuses there is no way of adding at all, and a screen offers it nowhere.
 *
 * Where a thing lands is the model's answer and not a guess: every way is tried against the model as the tree
 * stands, which is what keeps a screen from offering a place the menu would not take.
 */
import type { Descriptions, FieldDescription, KindDescription } from './kind-descriptions.ts';
import { REFERENCE_KIND_FIELD, sameStored, textOf, type StoredObject } from './stored-values.ts';
import { insertPart, type Insertion } from './tree-moves.ts';
import { locate, type Part, type Tree } from './tree.ts';

/** One way a thing can be added: as a part of a kind, through the change the model has already accepted for it. */
export interface AddingWay {
    /** The code of the kind of part the thing becomes. */
    readonly kind: string;
    /** What that kind of part reads under. */
    readonly label: string;
    /** The change to hand the model. */
    readonly insertion: Insertion;
}

/** What a thing a person fills in by hand becomes: a kind of part, and the field that kind leads by. */
export interface ByHand {
    readonly kind: KindDescription;
    readonly field: FieldDescription;
}

/** A place a part could be put: what would hold it, and which place in that list it would take. */
interface Place {
    readonly parentId: string | null;
    readonly index: number;
}

/** The field a kind of part leads by: the one reference it cannot stand without; null when it leads nowhere. */
const leadsBy = (kind: KindDescription): FieldDescription | null =>
    kind.fields.find((field) => field.type === 'reference' && field.required) ?? null;

/** Whether a field accepts a reference of this kind; a field that names no kind accepts every one. */
const accepts = (field: FieldDescription, code: string): boolean =>
    field.referenceKinds.length === 0 || field.referenceKinds.includes(code);

/**
 * The one place a thing added into `into` would take: the end of what that part holds, or the end of the bar when it
 * is added into no part; nothing at all when the menu no longer holds that part.
 */
function placeIn(tree: Tree, into: string | null): Place | null {
    if (into === null) {
        return { parentId: null, index: tree.parts.length };
    }
    const held = locate(tree.parts, into);

    return held === null ? null : { parentId: held.part.id, index: held.part.children.length };
}

/**
 * The change that adds a part of `kind` holding `values` into `into`; null when the model will not have it there.
 */
export function additionOf(
    descriptions: Descriptions,
    tree: Tree,
    into: string | null,
    kind: string,
    values: StoredObject
): Insertion | null {
    const place = placeIn(tree, into);
    if (place === null) {
        return null;
    }
    const insertion: Insertion = { kind, parentId: place.parentId, index: place.index, values };

    return insertPart(tree, descriptions, insertion).ok ? insertion : null;
}

/** One kind of part that stands inside another, with the change that adds one at the end of what it holds. */
export interface KindInside {
    readonly kind: KindDescription;
    readonly insertion: Insertion;
    /** Whether nothing of the shop leads to a part of this kind, so one is added with nothing to choose first. */
    readonly leadsNowhere: boolean;
}

/**
 * Every kind of part the model lets stand inside `into`, in the order the shop describes its kinds — the question a
 * screen asks before it offers to add anything, and the model's own answer rather than a rule of its own.
 */
export function kindsInside(descriptions: Descriptions, tree: Tree, into: string | null): readonly KindInside[] {
    const place = placeIn(tree, into);
    if (place === null) {
        return [];
    }
    const inside: KindInside[] = [];
    for (const kind of descriptions.parts) {
        const insertion: Insertion = { kind: kind.code, parentId: place.parentId, index: place.index, values: {} };
        if (insertPart(tree, descriptions, insertion).ok) {
            inside.push({ kind, insertion, leadsNowhere: leadsBy(kind) === null });
        }
    }

    return inside;
}

/** Every way a reference can be added in one place, in the order the shop describes its kinds of part. */
function waysAt(
    descriptions: Descriptions,
    tree: Tree,
    place: Place,
    reference: StoredObject,
    code: string
): readonly AddingWay[] {
    const ways: AddingWay[] = [];
    for (const kind of descriptions.parts) {
        const field = leadsBy(kind);
        if (field === null || !accepts(field, code)) {
            continue;
        }
        const insertion: Insertion = {
            kind: kind.code,
            parentId: place.parentId,
            index: place.index,
            values: { [field.name]: reference },
        };
        if (insertPart(tree, descriptions, insertion).ok) {
            ways.push({ kind: kind.code, label: kind.label, insertion });
        }
    }

    return ways;
}

/**
 * Every way the kinds allow a reference to be added into `into`, all of them in that one place; none at all when
 * nothing the reference becomes may stand there. One place for every way is what lets a screen say where a thing
 * will land before it is added.
 */
export function waysFor(
    descriptions: Descriptions,
    tree: Tree,
    into: string | null,
    reference: StoredObject
): readonly AddingWay[] {
    const code = textOf(reference, REFERENCE_KIND_FIELD);
    const place = placeIn(tree, into);
    if (code === null || place === null) {
        return [];
    }

    return waysAt(descriptions, tree, place, reference, code);
}

/**
 * What a thing filled in by hand becomes: the first kind of part that leads by a reference and stands inside `into`;
 * null when no kind of this shop does.
 */
export function byHandKind(descriptions: Descriptions, tree: Tree, into: string | null): ByHand | null {
    for (const { kind } of kindsInside(descriptions, tree, into)) {
        const field = leadsBy(kind);
        if (field !== null) {
            return { kind, field };
        }
    }

    return null;
}

/** Whether a part, or anything inside it, holds this reference in a field its own kind describes as one. */
function holds(descriptions: Descriptions, parts: readonly Part[], reference: StoredObject): boolean {
    for (const part of parts) {
        const kind = descriptions.parts.find((one) => one.code === part.kind);
        const fields = kind === undefined ? [] : kind.fields.filter((field) => field.type === 'reference');
        for (const field of fields) {
            const held = part.values[field.name];
            if (held !== undefined && sameStored(held, reference)) {
                return true;
            }
        }
        if (holds(descriptions, part.children, reference)) {
            return true;
        }
    }

    return false;
}

/**
 * Whether the menu already leads to this reference: some part of it, wherever it stands, holds that very reference
 * in one of the fields its kind describes. A part of a kind this shop says nothing about is passed over, since
 * nothing then says which of its fields is a reference.
 */
export const ledInMenu = (descriptions: Descriptions, tree: Tree, reference: StoredObject): boolean =>
    holds(descriptions, tree.parts, reference);
