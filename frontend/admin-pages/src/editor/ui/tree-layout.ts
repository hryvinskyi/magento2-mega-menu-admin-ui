/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the tree draws, in the order it draws it: a row for each part, what that row carries, and — while a part is
 * picked up — a place between the rows for each spot it could be put down.
 *
 * A part whose parts are collapsed is drawn alone: neither its rows nor the places inside it are on the screen, so
 * nothing can be dropped where nobody can see it land.
 *
 * Whether a place takes the part is never decided here. Each place asks the model to move the part there and keeps
 * its answer: the tree it would make, or the refusal with its code. A place that holds no parts at all (inside an
 * item that opens nothing, inside a link, inside the picked-up part itself) is not drawn, because no drop could
 * ever mean it.
 *
 * Places are numbered as the model counts them: the index a part is put at is its place among what the list holds
 * once the picked-up part has left it, so the same part in the same list is `index` n whichever side of itself the
 * place stands.
 */
import { glyphOf, partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import { placeUnder } from '../domain/containment.ts';
import { isFields } from '../domain/stored-values.ts';
import type { Refusal } from '../domain/tree-changes.ts';
import { movePart } from '../domain/tree-moves.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';

/** One part of the tree, where it stands, and where it stands among its siblings. */
export interface TreeRow {
    readonly type: 'row';
    readonly part: Part;
    /** How many parts stand above it; the bar's parts are at 0. */
    readonly depth: number;
    /** Null for a part of the bar. */
    readonly parentId: string | null;
    /** Its place among its siblings, counted from 1. */
    readonly position: number;
    readonly siblings: number;
    /** Whether it is the picked-up part or stands inside it. */
    readonly carried: boolean;
    /** The glyph its kind is drawn with; empty for a kind that names none, and for a kind nobody described. */
    readonly glyph: string;
    /** Whether what it is called is a title of its own, rather than the name of its kind. */
    readonly titled: boolean;
    /** Whether the parts inside it are drawn; null for a part that holds none, which cannot be collapsed. */
    readonly expanded: boolean | null;
}

/** One spot the picked-up part could be put down in. */
export interface DropSlot {
    readonly type: 'slot';
    /** What holds the part once it is there; null for the bar. */
    readonly parentId: string | null;
    readonly index: number;
    /** The depth the parts of that list stand at. */
    readonly depth: number;
    /** Why the model refuses the part there; null when it takes it. */
    readonly refusal: Refusal | null;
    /** Whether the part already stands exactly there, so that putting it down changes nothing. */
    readonly unchanged: boolean;
}

export type TreeEntry = TreeRow | DropSlot;

/** What names one spot, for the screen to find it again. */
export const slotKey = (parentId: string | null, index: number): string => JSON.stringify([parentId, index]);

/** The spots the part may be put down in, in the order they stand on the screen. */
export const allowedSlots = (entries: readonly TreeEntry[]): readonly DropSlot[] =>
    entries.filter((entry): entry is DropSlot => entry.type === 'slot' && entry.refusal === null);

interface Walk {
    readonly tree: Tree;
    readonly descriptions: Descriptions;
    /** The picked-up part; null when none is, or when the tree no longer has it. */
    readonly carriedId: string | null;
    /** The parts whose own parts the person has collapsed. */
    readonly collapsed: ReadonlySet<string>;
    readonly entries: TreeEntry[];
}

/** No part is collapsed: the tree as it is drawn before anybody closes anything. */
const NOTHING_COLLAPSED: ReadonlySet<string> = new Set<string>();

/** What a row carries of its own part, beside where that part stands. */
function drawnWith(walk: Walk, part: Part): Pick<TreeRow, 'glyph' | 'titled' | 'expanded'> {
    const kind = partKind(walk.descriptions, part.kind);

    return {
        glyph: kind === null ? '' : glyphOf(kind),
        titled: partTitle(walk.descriptions, part) !== null,
        expanded: part.children.length === 0 ? null : !walk.collapsed.has(part.id),
    };
}

function slotAt(walk: Walk, parentId: string | null, index: number, depth: number): DropSlot | null {
    const { carriedId, tree, descriptions } = walk;
    if (carriedId === null || (parentId !== null && !placeUnder(descriptions, tree.parts, parentId).ok)) {
        return null;
    }
    const change = movePart(tree, descriptions, { partId: carriedId, parentId, index });

    return {
        type: 'slot',
        parentId,
        index,
        depth,
        refusal: change.ok ? null : change.refusal,
        unchanged: change.ok && change.tree === tree,
    };
}

function walkList(walk: Walk, parentId: string | null, parts: readonly Part[], depth: number, inCarried: boolean): void {
    let gap = 0;
    for (const [at, part] of parts.entries()) {
        const carried = inCarried || part.id === walk.carriedId;
        if (!carried) {
            const slot = slotAt(walk, parentId, gap, depth);
            if (slot !== null) {
                walk.entries.push(slot);
            }
            gap += 1;
        }
        const row: TreeRow = {
            type: 'row',
            part,
            depth,
            parentId,
            position: at + 1,
            siblings: parts.length,
            carried,
            ...drawnWith(walk, part),
        };
        walk.entries.push(row);
        if (row.expanded !== false) {
            walkList(walk, part.id, part.children, depth + 1, carried);
        }
    }
    if (!inCarried) {
        const slot = slotAt(walk, parentId, gap, depth);
        if (slot !== null) {
            walk.entries.push(slot);
        }
    }
}

/**
 * The tree's rows with, while `carriedId` names a part of it, every spot that part could be put down in, placed
 * where it stands on the screen: before the part that would follow it, and after the last part of a list. The parts
 * inside a part named by `collapsed`, and the places among them, are left out.
 */
export function layoutTree(
    tree: Tree,
    descriptions: Descriptions,
    carriedId: string | null,
    collapsed: ReadonlySet<string> = NOTHING_COLLAPSED
): readonly TreeEntry[] {
    const carried = carriedId !== null && locate(tree.parts, carriedId) !== null ? carriedId : null;
    const walk: Walk = { tree, descriptions, carriedId: carried, collapsed, entries: [] };
    walkList(walk, null, tree.parts, 0, false);

    return walk.entries;
}

/**
 * What a part is called in its tree: its title in the default wording, else the first title there is. Null when the
 * part has none, or when its kind describes no field of titles.
 */
export function partTitle(descriptions: Descriptions, part: Part): string | null {
    const field = partKind(descriptions, part.kind)?.fields.find((candidate) => candidate.type === 'titles');
    const titles: unknown = field === undefined ? undefined : part.values[field.name];
    if (!isFields(titles)) {
        return null;
    }
    const written = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

    return written(titles['*']) ?? Object.values(titles).map(written).find((title) => title !== null) ?? null;
}

/** What a part is called on the screen: its title, else what its kind is called, else the code of its kind. */
export const partName = (descriptions: Descriptions, part: Part): string =>
    partTitle(descriptions, part) ?? partKind(descriptions, part.kind)?.label ?? part.kind;
