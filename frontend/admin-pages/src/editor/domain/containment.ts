/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where a part may stand, answered from what the kinds say about themselves and from nothing written here.
 *
 * Three things decide it: the kind of the part, the place the part that would hold it gives its children for the
 * fields it has now, and how many parts stand above it. An item holds nothing while nothing opens under it; a panel
 * opens from the bar alone; a dropdown opens while fewer than its own number of parts stand above it; a block stands
 * in a column; a link stands in a block. Each of those sentences is a description's, not this file's.
 *
 * The server checks all of it again when the draft is saved. This is the mirror that keeps the screen from offering a
 * drop the engine would refuse.
 */
import {
    partKind,
    submenuShape,
    type Descriptions,
    type KindDescription,
    type Place,
    type SubmenuDescription,
} from './kind-descriptions.ts';
import { textOf, type StoredObject } from './stored-values.ts';
import type { Refusal } from './tree-changes.ts';
import { locate, type Part } from './tree.ts';

/**
 * The shape of what opens under a part of `kind` with these fields; null when its kind names no such field, or when
 * the shape its field names describes itself as nothing.
 */
export function submenuUnder(
    descriptions: Descriptions,
    kind: KindDescription,
    values: StoredObject
): SubmenuDescription | null {
    const field = kind.submenuField;
    if (field === null) {
        return null;
    }
    const code = textOf(values, field) ?? textOf(kind.startingValues, field);

    return code === null ? null : submenuShape(descriptions, code);
}

/** The place the parts inside a part of `kind` with these fields stand in; null when none stands inside it. */
export function placeInside(descriptions: Descriptions, kind: string, values: StoredObject): Place | null {
    const described = partKind(descriptions, kind);
    if (described === null) {
        return null;
    }
    if (described.submenuField === null) {
        return described.placeOfChildren;
    }

    return submenuUnder(descriptions, described, values)?.placeOfChildren ?? null;
}

/** Whether a shape of submenu opens from an item standing in `place` with `depth` parts above it. */
export const opensIn = (submenu: SubmenuDescription, place: Place, depth: number): boolean =>
    submenu.places.includes(place) && (submenu.maxDepth === null || depth < submenu.maxDepth);

/** Why `part` may not stand in `place` with `depth` parts above it; null when it may. */
export function standingRefusal(
    descriptions: Descriptions,
    part: Part,
    place: Place,
    depth: number
): Refusal | null {
    const kind = partKind(descriptions, part.kind);
    if (kind === null) {
        return { code: 'kind-not-described', kind: part.kind };
    }
    if (!kind.places.includes(place)) {
        return { code: 'kind-may-not-stand-here', partId: part.id, kind: part.kind, place };
    }
    if (kind.submenuField === null) {
        return null;
    }
    const submenu = submenuUnder(descriptions, kind, part.values);
    if (submenu === null) {
        return { code: 'kind-not-described', kind: textOf(part.values, kind.submenuField) ?? part.kind };
    }

    return opensIn(submenu, place, depth)
        ? null
        : { code: 'submenu-may-not-open-here', partId: part.id, submenu: submenu.code, place };
}

/** Why `part`, or something inside it, may not stand in `place` with `depth` parts above it; null when all of them may. */
export function subtreeRefusal(
    descriptions: Descriptions,
    part: Part,
    place: Place,
    depth: number
): Refusal | null {
    const standing = standingRefusal(descriptions, part, place, depth);
    if (standing !== null) {
        return standing;
    }
    if (part.children.length === 0) {
        return null;
    }
    const inside = placeInside(descriptions, part.kind, part.values);
    if (inside === null) {
        return { code: 'inside-has-nowhere-to-stand', partId: part.id, kind: part.kind };
    }
    for (const child of part.children) {
        const refusal = subtreeRefusal(descriptions, child, inside, depth + 1);
        if (refusal !== null) {
            return refusal;
        }
    }

    return null;
}

/** Where the parts a part holds stand, or why nothing may be put in it. */
export type PlaceUnder =
    | { readonly ok: true; readonly place: Place; readonly depth: number }
    | { readonly ok: false; readonly refusal: Refusal };

/** The place and the depth of the parts `parentId` holds — the bar when it is null — or why it holds none. */
export function placeUnder(
    descriptions: Descriptions,
    parts: readonly Part[],
    parentId: string | null
): PlaceUnder {
    if (parentId === null) {
        return { ok: true, place: 'top', depth: 0 };
    }
    const located = locate(parts, parentId);
    if (located === null) {
        return { ok: false, refusal: { code: 'no-such-part', partId: parentId } };
    }
    const parent = located.part;
    if (partKind(descriptions, parent.kind) === null) {
        return { ok: false, refusal: { code: 'kind-not-described', kind: parent.kind } };
    }
    const place = placeInside(descriptions, parent.kind, parent.values);
    if (place === null) {
        return { ok: false, refusal: { code: 'place-holds-no-parts', partId: parent.id, kind: parent.kind } };
    }

    return { ok: true, place, depth: located.depth + 1 };
}
