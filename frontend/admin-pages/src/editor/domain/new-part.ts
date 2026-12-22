/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A new part of a kind, built from what that kind says a new one starts with.
 *
 * Every value a new part begins with — the width of a column, the link of an item that leads nowhere, the column a
 * panel opens with — comes from the kind's or the submenu's own description, so a kind another module brings is added
 * to a menu without a line of this island changing. The fields the screen hands over stand beside them, and a field
 * the kind does not describe is refused rather than written.
 *
 * A part is created, never placed: where it may stand is `containment.ts`, and putting it there is `tree-moves.ts`.
 */
import { placeInside, submenuUnder } from './containment.ts';
import { fieldShows } from './design-fields.ts';
import { fieldOf, partKind, type Descriptions, type KindDescription, type Place } from './kind-descriptions.ts';
import { following, mintedId, type NextId } from './part-ids.ts';
import { buildParts } from './part-shape.ts';
import type { StoredObject } from './stored-values.ts';
import { startOf } from './submenu-start.ts';
import type { Refusal } from './tree-changes.ts';
import type { Part } from './tree.ts';

/** A part, with what the next identifier is minted from; or why it was not created. */
export type Created =
    | { readonly ok: true; readonly part: Part; readonly nextId: NextId }
    | { readonly ok: false; readonly refusal: Refusal };

/** What a new part of a kind starts with where it is put: a field that does not show there starts with nothing. */
const startingValuesIn = (kind: KindDescription, place: Place | null): StoredObject =>
    Object.fromEntries(Object.entries(kind.startingValues).filter(([name]) => {
        const field = fieldOf(kind, name);

        return field === null || fieldShows(field, { place, valueOf: (beside) => kind.startingValues[beside] });
    }));

/**
 * A new part of the kind `code` to stand in `place`, with `values` beside the fields that kind starts with there,
 * holding whatever it starts out holding; `nextId` is what its identifier is minted from.
 */
export function createPart(
    descriptions: Descriptions,
    code: string,
    values: StoredObject,
    nextId: NextId,
    place: Place | null
): Created {
    const kind = partKind(descriptions, code);
    if (kind === null) {
        return { ok: false, refusal: { code: 'kind-not-described', kind: code } };
    }
    for (const field of Object.keys(values)) {
        if (fieldOf(kind, field) === null) {
            return { ok: false, refusal: { code: 'field-not-described', kind: code, field } };
        }
    }
    const own: StoredObject = { ...startingValuesIn(kind, place), ...values };
    const inside = placeInside(descriptions, code, own);
    const children: Part[] = [];
    let next = following(nextId);
    for (const childCode of kind.startingChildren) {
        const child = createPart(descriptions, childCode, {}, next, inside);
        if (!child.ok) {
            return child;
        }
        children.push(child.part);
        next = child.nextId;
    }
    const submenu = submenuUnder(descriptions, kind, own);
    const started = buildParts(descriptions, submenu === null ? [] : startOf(descriptions, null, code, own, submenu), next);

    return {
        ok: true,
        part: {
            id: mintedId(nextId),
            kind: code,
            values: own,
            children: [...children, ...started.parts],
            listsChildren: inside !== null,
        },
        nextId: started.nextId,
    };
}
