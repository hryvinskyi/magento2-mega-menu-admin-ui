/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The lists of a panel: the columns a panel holds and the blocks a column holds, and what a screen needs to add to
 * them, move a block between columns and take a part out.
 *
 * Nothing here names a kind. A part offers what the descriptions say may stand where its parts stand, so a kind
 * another module brings is offered the moment its description says it stands in a column. What may stand where, and
 * what a new part starts with, stays the model's: these functions say which part, which kinds and which place the
 * screen asks the model about, and the model answers.
 */
import { placeInside } from './containment.ts';
import type { Descriptions, KindDescription, Place } from './kind-descriptions.ts';
import { locate, type Located, type Part } from './tree.ts';
import type { Insertion, Move } from './tree-moves.ts';

/** The places whose parts a panel's screen lists: what stands in a panel, and what stands in a column. */
export const LISTED_PLACES = ['panel', 'column'] as const satisfies readonly Place[];

export type ListedPlace = (typeof LISTED_PLACES)[number];

export const isListedPlace = (place: Place | null): place is ListedPlace =>
    LISTED_PLACES.some((listed) => listed === place);

/** The listed place the parts inside `part` stand in; null when it holds none, or holds parts the screen does not list. */
export function listedPlaceOf(descriptions: Descriptions, part: Part): ListedPlace | null {
    const place = placeInside(descriptions, part.kind, part.values);

    return isListedPlace(place) ? place : null;
}

/** The kinds that may stand inside `holder`, in the order the descriptions give them. */
export function offeredKinds(descriptions: Descriptions, holder: Part): readonly KindDescription[] {
    const place = listedPlaceOf(descriptions, holder);

    return place === null ? [] : descriptions.parts.filter((kind) => kind.places.includes(place));
}

/** A new part of `kind` to put after everything `holderId` holds; null when the tree has no such part. */
export function appendInsertion(parts: readonly Part[], holderId: string, kind: string): Insertion | null {
    const holder = locate(parts, holderId);

    return holder === null ? null : { kind, parentId: holderId, index: holder.part.children.length, values: {} };
}

/** A part to put after everything `holderId` holds; null when the tree has no such part. */
export function moveToEnd(parts: readonly Part[], partId: string, holderId: string): Move | null {
    const holder = locate(parts, holderId);

    return holder === null ? null : { partId, parentId: holderId, index: holder.part.children.length };
}

/** The part that holds `partId`; null for a part of the bar, and for a part the tree does not have. */
function holderOf(parts: readonly Part[], partId: string): Located | null {
    const own = locate(parts, partId);

    return own === null || own.parentId === null ? null : locate(parts, own.parentId);
}

/** One column a block may move to, and its place among the columns of its panel, counted from 1. */
export interface ColumnChoice {
    readonly part: Part;
    readonly position: number;
}

/**
 * The other columns of the panel the block stands in, in their order; none for a part that is no block of a column.
 * A column is a part that holds what a block stands in, and the panel is whatever holds the column.
 */
export function columnsBeside(descriptions: Descriptions, parts: readonly Part[], partId: string): readonly ColumnChoice[] {
    const column = holderOf(parts, partId);
    if (column === null || listedPlaceOf(descriptions, column.part) !== 'column') {
        return [];
    }
    const panel = column.parentId === null ? null : locate(parts, column.parentId);
    const siblings = panel === null ? parts : panel.part.children;

    return siblings
        .map((part, at) => ({ part, position: at + 1 }))
        .filter((choice) => choice.part.id !== column.part.id && listedPlaceOf(descriptions, choice.part) === 'column');
}

/** Whether `partId` stands in one of the lists: it is a column of a panel or a block of a column. */
export function standsInList(descriptions: Descriptions, parts: readonly Part[], partId: string): boolean {
    const holder = holderOf(parts, partId);

    return holder !== null && listedPlaceOf(descriptions, holder.part) !== null;
}

/**
 * Whether a part of a list may be taken out as it stands. A part that holds a list of its own — a column holding
 * blocks — is emptied first, so that taking it out never loses what it holds without being asked.
 */
export const removable = (descriptions: Descriptions, part: Part): boolean =>
    listedPlaceOf(descriptions, part) === null || part.children.length === 0;
