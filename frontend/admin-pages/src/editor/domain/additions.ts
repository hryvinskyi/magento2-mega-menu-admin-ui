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
 * Where a thing lands is the model's answer and not a guess: each way is tried against the model, nearest place
 * first — inside the part a person has chosen, then at the end of the bar — and a way the model refuses everywhere
 * is no way at all. That is what keeps a screen from offering a place the menu would not take.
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

/** Where a thing could be put, nearest first: inside the chosen part, then at the end of the bar. */
function places(tree: Tree, selected: string | null): readonly Place[] {
    const bar: Place = { parentId: null, index: tree.parts.length };
    const chosen = selected === null ? null : locate(tree.parts, selected);

    return chosen === null ? [bar] : [{ parentId: chosen.part.id, index: chosen.part.children.length }, bar];
}

/**
 * The change that adds a part of `kind` holding `values`, in the nearest place the model takes it; null when no
 * place does.
 */
export function additionOf(
    descriptions: Descriptions,
    tree: Tree,
    selected: string | null,
    kind: string,
    values: StoredObject
): Insertion | null {
    for (const place of places(tree, selected)) {
        const insertion: Insertion = { kind, parentId: place.parentId, index: place.index, values };
        if (insertPart(tree, descriptions, insertion).ok) {
            return insertion;
        }
    }

    return null;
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
 * Every way the kinds allow a reference to be added, all of them in one place: the part a person has chosen when
 * anything of the kinds stands inside it, otherwise the end of the bar. One place for every way is what lets the
 * drawer say where a thing will land before it is added.
 */
export function waysFor(
    descriptions: Descriptions,
    tree: Tree,
    selected: string | null,
    reference: StoredObject
): readonly AddingWay[] {
    const code = textOf(reference, REFERENCE_KIND_FIELD);
    if (code === null) {
        return [];
    }
    for (const place of places(tree, selected)) {
        const ways = waysAt(descriptions, tree, place, reference, code);
        if (ways.length > 0) {
            return ways;
        }
    }

    return [];
}

/**
 * What a thing filled in by hand becomes: the first kind of part that leads by a reference and stands in the
 * nearest place; null when no kind of this shop does.
 */
export function byHandKind(descriptions: Descriptions, tree: Tree, selected: string | null): ByHand | null {
    for (const place of places(tree, selected)) {
        for (const kind of descriptions.parts) {
            const field = leadsBy(kind);
            if (field === null) {
                continue;
            }
            const insertion: Insertion = { kind: kind.code, parentId: place.parentId, index: place.index, values: {} };
            if (insertPart(tree, descriptions, insertion).ok) {
                return { kind, field };
            }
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
