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
 * A block that holds links is one row. Its links are listed, ordered and added in the block's own settings, so they
 * are no rows of the tree and nothing is dropped among them.
 *
 * A group of subcategories holds no parts, but where the menu can show its categories it is opened like a part that
 * does: the lines it is given are drawn under it, each a row the catalogue fills in, which nothing can be dropped on
 * or into. An item that opens a tab for each subcategory of a category is followed the same way by a line naming that
 * category, before the parts its panel holds.
 *
 * Places are numbered as the model counts them: the index a part is put at is its place among what the list holds
 * once the picked-up part has left it, so the same part in the same list is `index` n whichever side of itself the
 * place stands.
 */
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import { NOTHING_LINKED, type LinkedThings } from '../domain/linked-things.ts';
import { placeInside, placeUnder } from '../domain/containment.ts';
import { CATEGORY_GROUP_KIND } from '../domain/category-group.ts';
import { partGlyph } from '../domain/part-glyph.ts';
import { firstSubmenu } from '../domain/preview-frame.ts';
import { opensTabs } from '../domain/tab-source.ts';
import { leadingReferenceOf, typedTitleOf } from '../domain/part-title.ts';
import type { Refusal } from '../domain/tree-changes.ts';
import { movePart } from '../domain/tree-moves.ts';
import { locate, partIds, type Located, type Part, type Tree } from '../domain/tree.ts';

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
    /** The glyph it is drawn with; empty for a kind that names none, and for a kind nobody described. */
    readonly glyph: string;
    /** Whether the glyph is drawn in the accent's tone, as the glyph of a part the shop fills in is. */
    readonly accent: boolean;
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

/** A line the catalogue fills in under a part, drawn as a row nobody can change here. */
export interface AutoRow {
    readonly type: 'auto';
    /** What tells it from the other lines of the tree. */
    readonly key: string;
    /** How many parts stand above it. */
    readonly depth: number;
    readonly name: string;
    /** What the name leaves unsaid; empty when it leaves nothing. */
    readonly sub: string;
}

export type TreeEntry = TreeRow | DropSlot | AutoRow;

/** The lines the catalogue fills in under a part, given the list it stands in. */
export type GroupLines = (group: Part, siblings: readonly Part[]) => readonly Pick<AutoRow, 'key' | 'name' | 'sub'>[];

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
    /** What a part the catalogue fills in is followed by; null while the catalogue is not known. */
    readonly lines: GroupLines | null;
    readonly entries: TreeEntry[];
}

const NOTHING_COLLAPSED: ReadonlySet<string> = new Set<string>();

/** The parts above this one, outermost first, with their positions among their siblings. */
export function holders(parts: readonly Part[], partId: string): readonly Located[] {
    const trail: Located[] = [];
    let above = locate(parts, partId)?.parentId ?? null;
    while (above !== null) {
        const holder = locate(parts, above);
        if (holder === null) {
            break;
        }
        trail.unshift(holder);
        above = holder.parentId;
    }

    return trail;
}

/** The drawn row a part is found by: its own, else the one of the closest part holding it; null when neither is drawn. */
export function rowStandingFor(parts: readonly Part[], rowIds: readonly string[], partId: string): string | null {
    const outwards = [...holders(parts, partId).map(({ part }) => part.id), partId].reverse();

    return outwards.find((id) => rowIds.includes(id)) ?? null;
}

/** Start with one open branch. On returning, reveal the chosen row without changing unrelated branches. */
export function collapsedOnEntry(
    tree: Tree, descriptions: Descriptions, target: string | null, previous?: ReadonlySet<string> | null
): ReadonlySet<string> {
    const closed = new Set(previous ?? partIds(tree));
    if (!previous) {
        const first = firstSubmenu(descriptions, tree.parts) ?? tree.parts.find(part => part.kind === CATEGORY_GROUP_KIND);
        if (first) {
            closed.delete(first.id);
        }
    }
    if (target !== null) {
        for (const { part } of holders(tree.parts, target)) {
            closed.delete(part.id);
        }
    }
    return closed;
}

/** The parts of a part that are rows of the tree: all of them, and none of a block, whose settings list its links. */
const rowsInside = (descriptions: Descriptions, part: Part): readonly Part[] | null =>
    (placeInside(descriptions, part.kind, part.values) === 'block' ? null : part.children);

/** What a row carries of its own part, beside where that part stands. */
function drawnWith(walk: Walk, part: Part, parent: Part | null): Pick<TreeRow, 'glyph' | 'accent' | 'expanded'> {
    const glyph = partGlyph(walk.descriptions, part);
    const holdsLines = walk.lines !== null && drawsLines(walk.descriptions, part, parent);

    return {
        glyph: glyph.name,
        accent: glyph.accent,
        expanded: (rowsInside(walk.descriptions, part) ?? []).length === 0 && !holdsLines
            ? null
            : !walk.collapsed.has(part.id),
    };
}

/**
 * Whether the catalogue fills in lines under the part: a group of subcategories where the menu lists its categories
 * (in the bar or in an item's submenu), and an item that opens a tab for each subcategory of a category.
 */
function drawsLines(descriptions: Descriptions, part: Part, parent: Part | null): boolean {
    const showsCategories = part.kind === CATEGORY_GROUP_KIND
        && (parent === null || partKind(descriptions, parent.kind)?.submenuField !== null);

    return showsCategories || opensTabs(descriptions, part);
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

function walkList(
    walk: Walk,
    parent: Part | null,
    parts: readonly Part[],
    depth: number,
    inCarried: boolean
): void {
    const parentId = parent === null ? null : parent.id;
    let gap = 0;
    parts.forEach((part, at) => {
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
            ...drawnWith(walk, part, parent),
        };
        walk.entries.push(row);
        if (row.expanded !== false) {
            if (walk.lines !== null && drawsLines(walk.descriptions, part, parent)) {
                for (const line of walk.lines(part, parts)) {
                    walk.entries.push({ type: 'auto', depth: depth + 1, ...line });
                }
            }
            const inside = rowsInside(walk.descriptions, part);
            if (inside !== null) {
                walkList(walk, part, inside, depth + 1, carried);
            }
        }
    });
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
    collapsed: ReadonlySet<string> = NOTHING_COLLAPSED,
    lines: GroupLines | null = null
): readonly TreeEntry[] {
    const carried = carriedId !== null && locate(tree.parts, carriedId) !== null ? carriedId : null;
    const walk: Walk = { tree, descriptions, carriedId: carried, collapsed, lines, entries: [] };
    walkList(walk, null, tree.parts, 0, false);

    return walk.entries;
}

/**
 * What a part is called in its tree: its title as the store view under `view` reads it — read in none, its title in
 * the default wording, else the first title there is — else, as the shop shows a part left untitled, the name of the
 * thing it leads to. Null when the part has none of them, or when its kind describes no field of titles.
 */
export function partTitle(
    descriptions: Descriptions,
    part: Part,
    linked: LinkedThings = NOTHING_LINKED,
    view: string | null = null
): string | null {
    const typed = typedTitleOf(descriptions, part, view);
    if (typed !== null) {
        return typed;
    }
    const lead = leadingReferenceOf(descriptions, part);

    return lead === null ? null : linked(lead)?.name ?? null;
}

/**
 * What a part is called on the screen: its title, else the name of what it leads to, else what its kind is called,
 * else the code of its kind.
 */
export const partName = (
    descriptions: Descriptions,
    part: Part,
    linked: LinkedThings = NOTHING_LINKED,
    view: string | null = null
): string => partTitle(descriptions, part, linked, view) ?? partKind(descriptions, part.kind)?.label ?? part.kind;
