/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Adding something to a menu: the ways the kinds allow a thing to be added, where each way puts it, and whether the
 * bar already leads to it.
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
import { columnWidth, referencesFromAbove } from './blocks.ts';
import { CATEGORY_GROUP_KIND } from './category-group.ts';
import { DEFAULT_STORE_VIEW } from './field-values.ts';
import { partKind, titleFieldOf, type Descriptions, type FieldDescription, type KindDescription } from './kind-descriptions.ts';
import { leadingReferenceOf } from './part-title.ts';
import { REFERENCE_KIND_FIELD, sameStored, textOf, type StoredObject } from './stored-values.ts';
import { insertPart, type Insertion } from './tree-moves.ts';
import { locate, type Tree } from './tree.ts';

/** One way a thing can be added: as a part of a kind, through the change the model has already accepted for it. */
export interface AddingWay {
    /** The code of the kind of part the thing becomes. */
    readonly kind: string;
    /** What that kind of part reads under. */
    readonly label: string;
    /** The change to hand the model. */
    readonly insertion: Insertion;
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
        const values = into === null ? {} : columnWidth(descriptions, tree.parts, into, kind);
        const insertion: Insertion = { kind: kind.code, parentId: place.parentId, index: place.index, values };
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

/** What a person fills in for a thing of the menu's own that nothing of the shop leads to. */
export interface OwnThing {
    /** The title the new part starts with, in the default wording. */
    readonly title: string;
    /** The submenu the new part opens, when the kinds let it; the part is added without one when they do not. */
    readonly submenu?: string;
}

/** The way a kind of part is added into `into` holding `values`, when the model takes it there; null when it does not. */
function wayOf(
    descriptions: Descriptions,
    tree: Tree,
    into: string | null,
    kind: KindDescription,
    values: StoredObject
): AddingWay | null {
    const insertion = additionOf(descriptions, tree, into, kind.code, values);

    return insertion === null ? null : { kind: kind.code, label: kind.label, insertion };
}

/**
 * How a thing of the menu's own — one that leads by `reference` and is made up by the person, not found in the
 * shop — is added into `into`: as the first kind of part that leads by a reference of that kind and may stand there,
 * titled and, when asked and when the kinds allow it, opening the submenu asked for. Null when no kind may stand
 * there leading by it.
 */
export function addingWith(
    descriptions: Descriptions,
    tree: Tree,
    into: string | null,
    reference: StoredObject,
    own: OwnThing
): AddingWay | null {
    const code = textOf(reference, REFERENCE_KIND_FIELD);
    for (const kind of descriptions.parts) {
        const field = leadsBy(kind);
        if (code === null || field === null || !accepts(field, code)) {
            continue;
        }
        const title = titleFieldOf(kind);
        const started: StoredObject = {
            [field.name]: reference,
            ...(title === null ? {} : { [title.name]: { [DEFAULT_STORE_VIEW]: own.title } }),
        };
        const opening = own.submenu !== undefined && kind.submenuField !== null
            ? wayOf(descriptions, tree, into, kind, { ...started, [kind.submenuField]: own.submenu })
            : null;
        const way = opening ?? wayOf(descriptions, tree, into, kind, started);
        if (way !== null) {
            return way;
        }
    }

    return null;
}

/**
 * How a group of subcategories is added into `into`: over the category the part it is added into leads to, or over
 * the top of the catalogue when it is added to the bar or that part leads to no category. Null where the kinds do
 * not let a group stand.
 */
export function groupWay(descriptions: Descriptions, tree: Tree, into: string | null): AddingWay | null {
    const kind = partKind(descriptions, CATEGORY_GROUP_KIND);
    if (kind === null) {
        return null;
    }

    return wayOf(descriptions, tree, into, kind, into === null ? {} : referencesFromAbove(descriptions, tree.parts, into, kind));
}

/**
 * Whether the bar already leads to this reference: an item of the bar has it for its own link. What only a submenu
 * leads to is not in the bar, and neither are the categories a group brings.
 */
export const ledInBar = (descriptions: Descriptions, tree: Tree, reference: StoredObject): boolean =>
    tree.parts.some((part) => {
        const lead = part.kind === CATEGORY_GROUP_KIND ? null : leadingReferenceOf(descriptions, part);

        return lead !== null && sameStored(lead, reference);
    });
