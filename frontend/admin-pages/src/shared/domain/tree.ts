/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A menu's tree as the editor holds it: parts, each with its identifier, its kind, its own fields and the parts
 * inside it, and where each part stands.
 *
 * A tree is a value. Nothing here changes one: every operation answers another tree, and the parts of the branches it
 * does not touch are the very same parts, so what was not edited is what the save sends back.
 *
 * What may be done to a tree, and what the kinds refuse, is `tree-moves.ts`; this file only reads and rebuilds.
 */
import type { NextId } from './part-ids.ts';
import type { StoredObject } from './stored-values.ts';

/** One node of the tree: an item, a column, a block, a link, a category group, or a kind another module brought. */
export interface Part {
    readonly id: string;
    readonly kind: string;
    /** The part's own fields, as they are stored, including every field no form of this screen edits. */
    readonly values: StoredObject;
    readonly children: readonly Part[];
    /** Whether the stored form lists the parts inside it, so a part that arrived with an empty list keeps one. */
    readonly listsChildren: boolean;
}

export interface Tree {
    readonly parts: readonly Part[];
    /** The form of the stored document, carried so a draft this screen did not write comes back under its own. */
    readonly version: number;
    /** Advanced by every change that changes something, so a screen can tell it is ahead of the saved draft. */
    readonly revision: number;
    /** What the next identifier the editor mints is taken from. */
    readonly nextId: NextId;
}

/** A part and where it stands: what holds it, which place in that list it takes, and how many parts stand above it. */
export interface Located {
    readonly part: Part;
    /** Null for a part of the bar. */
    readonly parentId: string | null;
    readonly index: number;
    readonly depth: number;
}

function locateIn(
    parts: readonly Part[],
    partId: string,
    parentId: string | null,
    depth: number
): Located | null {
    let index = 0;
    for (const part of parts) {
        if (part.id === partId) {
            return { part, parentId, index, depth };
        }
        const inside = locateIn(part.children, partId, part.id, depth + 1);
        if (inside !== null) {
            return inside;
        }
        index += 1;
    }

    return null;
}

/** The part with this identifier and where it stands; null when the tree does not have it. */
export const locate = (parts: readonly Part[], partId: string): Located | null => locateIn(parts, partId, null, 0);

/** The identifiers of `part` and of everything inside it. */
export function subtreeIds(part: Part): readonly string[] {
    const ids: string[] = [part.id];
    for (const child of part.children) {
        ids.push(...subtreeIds(child));
    }

    return ids;
}

function idsOf(parts: readonly Part[]): readonly string[] {
    const ids: string[] = [];
    for (const part of parts) {
        ids.push(...subtreeIds(part));
    }

    return ids;
}

/** Every identifier of the tree, the parts of a branch after the part that holds them. */
export const partIds = (tree: Tree): readonly string[] => idsOf(tree.parts);

/** Whether two sets of parts hold the same identifiers in the same order and nesting. */
export function sameOrder(one: readonly Part[], other: readonly Part[]): boolean {
    const ours = idsOf(one);
    const theirs = idsOf(other);

    return ours.length === theirs.length && ours.every((id, index) => id === theirs[index]);
}

/** The list with `part` at `index`, which is the end of the list when it lies past it. */
function spliced(parts: readonly Part[], index: number, part: Part): readonly Part[] {
    const place = Math.max(0, Math.min(index, parts.length));

    return [...parts.slice(0, place), part, ...parts.slice(place)];
}

/**
 * The parts with `part` put at `index` of what `parentId` holds, the bar when that is null.
 *
 * The parts as they are when no part has that identifier: whoever changes a tree has resolved the part that holds the
 * new one first, and says why it cannot hold it (`tree-moves.ts`).
 */
export function insertInto(
    parts: readonly Part[],
    parentId: string | null,
    index: number,
    part: Part
): readonly Part[] {
    if (parentId === null) {
        return spliced(parts, index, part);
    }
    const next: Part[] = [];
    let touched = false;
    for (const candidate of parts) {
        if (candidate.id === parentId) {
            next.push({ ...candidate, children: spliced(candidate.children, index, part), listsChildren: true });
            touched = true;
            continue;
        }
        const children = insertInto(candidate.children, parentId, index, part);
        next.push(children === candidate.children ? candidate : { ...candidate, children });
        touched = touched || children !== candidate.children;
    }

    return touched ? next : parts;
}

/** The parts without the one with this identifier, and without everything inside it. */
export function withoutPart(parts: readonly Part[], partId: string): readonly Part[] {
    const next: Part[] = [];
    let touched = false;
    for (const candidate of parts) {
        if (candidate.id === partId) {
            touched = true;
            continue;
        }
        const children = withoutPart(candidate.children, partId);
        next.push(children === candidate.children ? candidate : { ...candidate, children });
        touched = touched || children !== candidate.children;
    }

    return touched ? next : parts;
}

/** The parts with `part` in the place of the one that shares its identifier. */
export function replacePart(parts: readonly Part[], part: Part): readonly Part[] {
    const next: Part[] = [];
    let touched = false;
    for (const candidate of parts) {
        if (candidate.id === part.id) {
            next.push(part);
            touched = true;
            continue;
        }
        const children = replacePart(candidate.children, part);
        next.push(children === candidate.children ? candidate : { ...candidate, children });
        touched = touched || children !== candidate.children;
    }

    return touched ? next : parts;
}
