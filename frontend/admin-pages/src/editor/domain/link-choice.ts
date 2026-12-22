/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a part becomes when a person says what sort of thing it is to lead to. Every choice is whole: it has a target,
 * it keeps the name it showed when the new target has none to give, and an item that leads nowhere opens something.
 */
import type { Catalogue } from './catalogue-rows.ts';
import { placeUnder, opensIn, submenuUnder } from './containment.ts';
import { DEFAULT_STORE_VIEW, isObject } from './field-values.ts';
import { partKind, titleFieldOf, type Descriptions, type KindDescription } from './kind-descriptions.ts';
import { firstTarget } from './link-target.ts';
import { ADDRESS_FIELD, ADDRESS_REFERENCE_KIND, NO_REFERENCE_KIND } from './reference-kinds.ts';
import { REFERENCE_KIND_FIELD, type StoredObject } from './stored-values.ts';
import { locate, type Part } from './tree.ts';

/** How an address somebody is about to type starts. */
export const ADDRESS_START = 'https://';

/** The sort of thing chosen, and the words the part is named by when nothing else names it. */
export interface ChosenLink {
    readonly code: string;
    /** The name the part shows until now; empty when it shows none. */
    readonly shown: string;
    /** The name of a new part nobody named. */
    readonly untitled: string;
}

const NAMELESS: ReadonlyMap<string, StoredObject> = new Map<string, StoredObject>([
    [ADDRESS_REFERENCE_KIND, { [REFERENCE_KIND_FIELD]: ADDRESS_REFERENCE_KIND, [ADDRESS_FIELD]: ADDRESS_START }],
    [NO_REFERENCE_KIND, { [REFERENCE_KIND_FIELD]: NO_REFERENCE_KIND }],
]);

/** The reference a field starts with when `code` is chosen for it; null when the shop has nothing of that sort. */
export function startingReference(
    descriptions: Descriptions,
    catalogue: Catalogue | null,
    bar: readonly Part[],
    code: string
): StoredObject | null {
    return NAMELESS.get(code) ?? (catalogue === null ? null : firstTarget(descriptions, catalogue, bar, code));
}

/** The first submenu that holds parts and opens where the item stands; null when there is none. */
function openingFor(descriptions: Descriptions, bar: readonly Part[], part: Part): string | null {
    const under = placeUnder(descriptions, bar, locate(bar, part.id)?.parentId ?? null);

    return descriptions.submenus.find((shape) =>
        shape.placeOfChildren !== null && under.ok && opensIn(shape, under.place, under.depth))?.code ?? null;
}

/** The submenu an item that is to lead nowhere is given, when it opens nothing as it is. */
function openingField(descriptions: Descriptions, bar: readonly Part[], part: Part, kind: KindDescription, code: string): StoredObject {
    const closed = submenuUnder(descriptions, kind, part.values)?.placeOfChildren === null;
    if (code !== NO_REFERENCE_KIND || kind.submenuField === null || !closed) {
        return {};
    }
    const opening = openingFor(descriptions, bar, part);

    return opening === null ? {} : { [kind.submenuField]: opening };
}

/** The fields that change with what `part` leads to; null when the shop has nothing of the sort chosen. */
export function linkChoice(
    descriptions: Descriptions,
    catalogue: Catalogue | null,
    bar: readonly Part[],
    part: Part,
    chosen: ChosenLink
): StoredObject | null {
    const kind = partKind(descriptions, part.kind);
    const title = kind === null ? null : titleFieldOf(kind);
    const lead = title?.fallbackField;
    const reference = startingReference(descriptions, catalogue, bar, chosen.code);
    if (kind === null || title === null || lead === undefined || reference === null) {
        return null;
    }
    const held = part.values[title.name];
    const titles = isObject(held) ? held : {};
    const naming = NAMELESS.has(chosen.code) && !titles[DEFAULT_STORE_VIEW]
        ? { [title.name]: { ...titles, [DEFAULT_STORE_VIEW]: chosen.shown || chosen.untitled } }
        : {};

    return { [lead]: reference, ...naming, ...openingField(descriptions, bar, part, kind, chosen.code) };
}
