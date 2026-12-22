/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a submenu starts with under one item. The engine says which parts a shape of submenu starts with; the parts it
 * calls the item's category's own are resolved here, because only the menu being edited knows what the item leads to
 * and only the catalogue what stands under it.
 */
import type { Catalogue } from './catalogue-rows.ts';
import { isObject } from './field-values.ts';
import { partKind, type Descriptions, type StartingPart, type SubmenuDescription } from './kind-descriptions.ts';
import { isBranch } from './link-target.ts';
import type { NewPart } from './part-shape.ts';
import { CATEGORY_REFERENCE_KIND } from './reference-kinds.ts';
import { REFERENCE_KIND_FIELD, type StoredObject } from './stored-values.ts';

/**
 * The category an item leads to, when it has subcategories to list; null for an item that leads anywhere else. Before
 * the catalogue is read every category counts, since the engine leaves out a group with nothing in it.
 */
export function branchOf(
    descriptions: Descriptions,
    catalogue: Catalogue | null,
    kind: string,
    values: StoredObject
): StoredObject | null {
    for (const field of partKind(descriptions, kind)?.fields ?? []) {
        const held = values[field.name];
        if (field.type !== 'reference' || !field.required || !isObject(held) || held[REFERENCE_KIND_FIELD] !== CATEGORY_REFERENCE_KIND) {
            continue;
        }
        const id = held['id'];
        if (typeof id === 'number' && (catalogue === null || isBranch(catalogue, id))) {
            return held;
        }
    }

    return null;
}

/** The fields of a starting part, with the category it is about in every reference its kind requires. */
function about(descriptions: Descriptions, part: StartingPart, category: StoredObject): StoredObject {
    const required = (partKind(descriptions, part.kind)?.fields ?? [])
        .filter((field) => field.type === 'reference' && field.required && part.values[field.name] === undefined);

    return { ...part.values, ...Object.fromEntries(required.map((field) => [field.name, category])) };
}

const resolved = (descriptions: Descriptions, parts: readonly StartingPart[], branch: StoredObject | null): readonly NewPart[] =>
    parts.flatMap((part): readonly NewPart[] => {
        if (part.ofItemCategory && branch === null) {
            return [];
        }

        return [{
            kind: part.kind,
            values: part.ofItemCategory && branch !== null ? about(descriptions, part, branch) : part.values,
            parts: resolved(descriptions, part.parts, branch),
        }];
    });

/** The parts an item of `kind` holding `values` starts with when it is given the submenu `shape`. */
export const startOf = (
    descriptions: Descriptions,
    catalogue: Catalogue | null,
    kind: string,
    values: StoredObject,
    shape: SubmenuDescription
): readonly NewPart[] => resolved(descriptions, shape.startingParts, branchOf(descriptions, catalogue, kind, values));
