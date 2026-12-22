/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Parts on their way into a menu: what they are and hold, before they stand anywhere, and how they become parts of a
 * tree with identifiers of its own.
 */
import { placeInside } from './containment.ts';
import type { Descriptions } from './kind-descriptions.ts';
import { following, mintedId, type NextId } from './part-ids.ts';
import type { StoredObject } from './stored-values.ts';
import type { Part } from './tree.ts';

/**
 * A part ready to put into the menu: its kind, its fields and what stands inside it.
 * It carries no identifier, because an identifier is unique within one tree and is minted by whoever puts it there.
 */
export interface NewPart {
    readonly kind: string;
    readonly values: StoredObject;
    readonly parts: readonly NewPart[];
}

/** Parts built for a tree, and what the next identifier is minted from. */
export interface BuiltParts {
    readonly parts: readonly Part[];
    readonly nextId: NextId;
}

/** The part under the identifier `id`, with everything inside it minted from `nextId`. */
export function buildPart(
    descriptions: Descriptions,
    shape: NewPart,
    id: string,
    nextId: NextId
): { readonly part: Part; readonly nextId: NextId } {
    const inside = buildParts(descriptions, shape.parts, nextId);

    return {
        part: {
            id,
            kind: shape.kind,
            values: shape.values,
            children: inside.parts,
            listsChildren: placeInside(descriptions, shape.kind, shape.values) !== null,
        },
        nextId: inside.nextId,
    };
}

/** The parts under identifiers minted from `nextId`, each before what stands inside it. */
export function buildParts(descriptions: Descriptions, shapes: readonly NewPart[], nextId: NextId): BuiltParts {
    const parts: Part[] = [];
    let next = nextId;
    for (const shape of shapes) {
        const built = buildPart(descriptions, shape, mintedId(next), following(next));
        parts.push(built.part);
        next = built.nextId;
    }

    return { parts, nextId: next };
}
