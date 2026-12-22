/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A group can keep following the catalogue, become links in its column or expand into items in the bar or dropdown.
 * A replacement in a column keeps the original identifier so a display rule still refers to that block.
 *
 * A group's entries name their category by a reference rather than by a place in a list, so a category moved in the
 * catalogue keeps what was typed for it. An entry a person empties is dropped: a group keeps entries for the
 * categories something was typed for, not for every category it prints.
 */
import { placeUnder, subtreeRefusal } from './containment.ts';
import { isObject } from './field-values.ts';
import type { Descriptions } from './kind-descriptions.ts';
import { following, mintedId } from './part-ids.ts';
import { buildPart, type NewPart } from './part-shape.ts';
import { CATEGORY_REFERENCE_KIND } from './reference-kinds.ts';
import { REFERENCE_KIND_FIELD, type StoredObject, type StoredValue } from './stored-values.ts';
import { changed, refused, type Change } from './tree-changes.ts';
import { insertInto, locate, replacePart, withoutPart, type Part, type Tree } from './tree.ts';

/** The kind of part a category group is, as the shop's kinds name it: the one kind this screen is for. */
export const CATEGORY_GROUP_KIND = 'cats';

/**
 * The rule the server names when a group leaves a subcategory out because the group itself says so: the one rule of
 * the engine this screen can both set and take off, since every other one belongs to the catalogue or to the shop.
 */
export const LEFT_OUT_BY_HAND = 'leftOutByHand';

/** The field of a group naming whose subcategories it lists. */
export const LISTED_UNDER = 'root';

/** The field of a group holding the entries it keeps for single categories. */
const ENTRIES = 'ov';

/** The field of a group that makes it take in only the categories no item of the bar leads to. */
const REST = 'rest';

/** The field of one such entry naming the category it is about. */
const CATEGORY = 'cat';

/** The field of one such entry that leaves its category out of the menu. */
const LEFT_OUT = 'hide';

/** The field of a reference to a category naming the category's row. */
const CATEGORY_ID = 'id';

/** The entries a group keeps for single categories, as the stored form holds them. */
function entriesOf(group: Part): readonly StoredObject[] {
    const held = group.values[ENTRIES];

    return Array.isArray(held) ? held.filter((entry): entry is StoredObject => isObject(entry)) : [];
}

/** The category one entry of a group is about; null when it names none, or names something that is no category. */
function categoryOf(entry: StoredObject): number | null {
    const reference = entry[CATEGORY];
    if (!isObject(reference) || reference[REFERENCE_KIND_FIELD] !== CATEGORY_REFERENCE_KIND) {
        return null;
    }
    const id = reference[CATEGORY_ID];

    return typeof id === 'number' ? id : null;
}

/** One entry of a group with the mark that leaves its category out set, or taken off. */
function marked(entry: StoredObject, hidden: boolean): StoredObject {
    const kept: Record<string, StoredValue> = {};
    for (const [field, value] of Object.entries(entry)) {
        if (field !== LEFT_OUT) {
            kept[field] = value;
        }
    }

    return hidden ? { ...kept, [LEFT_OUT]: true } : kept;
}

/** Retain the other store titles, badge and visibility when a single override changes. */
export function overrideField(group: Part, id: number, field: string, value: StoredValue): StoredValue {
    const entries = entriesOf(group);
    const original = entries.find((entry) => categoryOf(entry) === id);
    const next: Record<string, StoredValue> = { ...original, cat: { k: CATEGORY_REFERENCE_KIND, id } };
    if (value === '' || (isObject(value) && Object.keys(value).length === 0)) {
        delete next[field];
    } else {
        next[field] = value;
    }
    const updated = saysSomething(next) ? [next] : [];

    return original ? entries.flatMap((entry) => entry === original ? updated : [entry]) : [...entries, ...updated];
}

/** How many single categories the group `partId` kept something for in `from` and keeps nothing for in `to`. */
export function categoriesForgotten(from: Tree, to: Tree, partId: string): number {
    const [had, has] = [from, to].map((tree) => {
        const group = locate(tree.parts, partId)?.part;

        return new Set(group === undefined ? [] : entriesOf(group).map(categoryOf));
    });

    return [...had ?? []].filter((id) => !has?.has(id)).length;
}

/** Whether an entry holds anything beside the category it is about, so that keeping it says something. */
const saysSomething = (entry: StoredObject): boolean => Object.keys(entry).some((field) => field !== CATEGORY);

/** The entry a group gets for a category it holds none for, which is there to leave that category out. */
const leavingOut = (categoryId: number): StoredObject => ({
    [CATEGORY]: { [REFERENCE_KIND_FIELD]: CATEGORY_REFERENCE_KIND, [CATEGORY_ID]: categoryId },
    [LEFT_OUT]: true,
});

/**
 * The entries of a group with one of its subcategories left out of the menu, or put back.
 *
 * The entry of a category put back is dropped when nothing else was typed for it, so that leaving a category out and
 * putting it back leaves the group as it was.
 */
export function hiddenInGroup(group: Part, categoryId: number, hidden: boolean): StoredValue {
    const entries = entriesOf(group);
    const kept = entries.flatMap((entry): readonly StoredObject[] => {
        if (categoryOf(entry) !== categoryId) {
            return [entry];
        }
        const changedEntry = marked(entry, hidden);

        return saysSomething(changedEntry) ? [changedEntry] : [];
    });

    return entries.some((entry) => categoryOf(entry) === categoryId) ? kept : [...kept, leavingOut(categoryId)];
}

/** The category a reference leads to; null for a reference to anything else, and for none. */
export function categoryLedTo(reference: StoredObject | null): number | null {
    const id = reference?.[REFERENCE_KIND_FIELD] === CATEGORY_REFERENCE_KIND ? reference[CATEGORY_ID] : undefined;

    return typeof id === 'number' ? id : null;
}

/**
 * The parts of the bar with a category left out of every group that takes in the categories no item of the bar leads
 * to. A category whose item a person took out would come back there by itself; left out, it waits in the group's list
 * to be switched on.
 */
export const leftOutOfRest = (bar: readonly Part[], categoryId: number): readonly Part[] => bar.map((part) =>
    (part.kind === CATEGORY_GROUP_KIND && part.values[REST] === true
        ? { ...part, values: { ...part.values, [ENTRIES]: hiddenInGroup(part, categoryId, true) } }
        : part));

/**
 * Whether a group standing where this one stands can become a block of links at all.
 *
 * A link stands in a block and a block stands in a column, so a group of the bar or of a dropdown would have to
 * become items of the bar instead, which cannot be done by a single block. This is the mirror
 * that keeps the screen from offering what the engine would refuse.
 */
export function becomesLinks(descriptions: Descriptions, parts: readonly Part[], partId: string): boolean {
    const located = locate(parts, partId);
    if (located === null) {
        return false;
    }
    const under = placeUnder(descriptions, parts, located.parentId);

    return under.ok && under.place === 'column';
}

/**
 * The tree with the replacement in the place of `partId`, which keeps its identifier while the parts
 * inside it are minted identifiers of their own.
 *
 * The kinds decide whether the new part may stand where the old one stood, and refuse it where they do not: the
 * server refuses the same thing when the draft is saved, and this is the mirror that keeps the screen from offering a
 * change the engine would not read.
 */
export function replaceWithPart(tree: Tree, descriptions: Descriptions, partId: string, shape: NewPart): Change {
    const located = locate(tree.parts, partId);
    if (located === null) {
        return refused({ code: 'no-such-part', partId });
    }
    const under = placeUnder(descriptions, tree.parts, located.parentId);
    if (!under.ok) {
        return refused(under.refusal);
    }
    const built = buildPart(descriptions, shape, partId, tree.nextId);
    const standing = subtreeRefusal(descriptions, built.part, under.place, under.depth);
    if (standing !== null) {
        return refused(standing);
    }

    return changed({
        ...tree,
        parts: replacePart(tree.parts, built.part),
        revision: tree.revision + 1,
        nextId: built.nextId,
    });
}

/** Expand in place. The bar retains its group for categories added to the catalogue later. */
export function expandGroup(tree: Tree, descriptions: Descriptions, partId: string, items: readonly NewPart[]): Change {
    const group = locate(tree.parts, partId);
    if (!group) {
        return refused({ code: 'no-such-part', partId });
    }
    const under = placeUnder(descriptions, tree.parts, group.parentId);
    if (!under.ok) {
        return refused(under.refusal);
    }
    let parts = group.parentId === null
        ? replacePart(tree.parts, { ...group.part, values: { ...group.part.values, rest: true } })
        : withoutPart(tree.parts, partId);
    let nextId = tree.nextId;
    let index = group.index;
    for (const item of items) {
        const built = buildPart(descriptions, item, mintedId(nextId), following(nextId));
        const reason = subtreeRefusal(descriptions, built.part, under.place, under.depth);
        if (reason) {
            return refused(reason);
        }
        nextId = built.nextId;
        parts = insertInto(parts, group.parentId, index, built.part);
        index += 1;
    }

    return changed({ ...tree, parts, nextId, revision: tree.revision + 1 });
}
