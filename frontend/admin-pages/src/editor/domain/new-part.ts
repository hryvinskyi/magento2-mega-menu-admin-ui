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
import { fieldOf, partKind, type Descriptions, type KindDescription } from './kind-descriptions.ts';
import { mintedId } from './part-ids.ts';
import type { StoredObject } from './stored-values.ts';
import type { Refusal } from './tree-changes.ts';
import type { Part } from './tree.ts';

/** A part, with the counter the next identifier is minted from; or why it was not created. */
export type Created =
    | { readonly ok: true; readonly part: Part; readonly nextId: number }
    | { readonly ok: false; readonly refusal: Refusal };

/** The kinds a new part of this kind starts out holding: its own, and the submenu's when a field names one. */
function startingChildren(
    descriptions: Descriptions,
    kind: KindDescription,
    values: StoredObject
): readonly string[] {
    const submenu = submenuUnder(descriptions, kind, values);

    return submenu === null ? kind.startingChildren : [...kind.startingChildren, ...submenu.startingChildren];
}

/**
 * A new part of the kind `code`, with `values` beside the fields that kind starts with, holding whatever it starts
 * out holding; `nextId` is the counter its identifier is minted from.
 */
export function createPart(
    descriptions: Descriptions,
    code: string,
    values: StoredObject,
    nextId: number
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
    const own: StoredObject = { ...kind.startingValues, ...values };
    const children: Part[] = [];
    let counter = nextId + 1;
    for (const childCode of startingChildren(descriptions, kind, own)) {
        const child = createPart(descriptions, childCode, {}, counter);
        if (!child.ok) {
            return child;
        }
        children.push(child.part);
        counter = child.nextId;
    }

    return {
        ok: true,
        part: {
            id: mintedId(nextId),
            kind: code,
            values: own,
            children,
            listsChildren: placeInside(descriptions, code, own) !== null,
        },
        nextId: counter,
    };
}
