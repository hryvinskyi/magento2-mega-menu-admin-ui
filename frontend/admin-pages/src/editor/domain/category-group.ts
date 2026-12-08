/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A category group's own two changes to the menu, and the one kind this island names.
 *
 * A group follows the catalogue: what it prints is worked out from the shop, which is why the server answers that and
 * this file never does. What a person changes here is what the group itself holds — the entry it keeps for a single
 * category, which leaves that category out — and whether the group goes on following the catalogue at all: the links
 * the server worked out take its place under its own identifier, so a display rule written for it keeps pointing at
 * the block that replaced it.
 *
 * A group's entries name their category by a reference rather than by a place in a list, so a category moved in the
 * catalogue keeps what was typed for it. An entry a person empties is dropped: a group keeps entries for the
 * categories something was typed for, not for every category it prints.
 */
import { placeInside, placeUnder, subtreeRefusal } from './containment.ts';
import { isObject } from './field-values.ts';
import type { Descriptions } from './kind-descriptions.ts';
import { mintedId } from './part-ids.ts';
import { REFERENCE_KIND_FIELD, type StoredObject, type StoredValue } from './stored-values.ts';
import { changed, refused, type Change } from './tree-changes.ts';
import { locate, replacePart, type Part, type Tree } from './tree.ts';

/** The kind of part a category group is, as the shop's kinds name it: the one kind this screen is for. */
export const CATEGORY_GROUP_KIND = 'cats';

/** The kind of reference that leads to a category of this shop, as the shop's kinds of reference name it. */
export const CATEGORY_REFERENCE_KIND = 'cat';

/**
 * The rule the server names when a group leaves a subcategory out because the group itself says so: the one rule of
 * the engine this screen can both set and take off, since every other one belongs to the catalogue or to the shop.
 */
export const LEFT_OUT_BY_HAND = 'leftOutByHand';

/** The field of a group holding the entries it keeps for single categories. */
const ENTRIES = 'ov';

/** The field of one such entry naming the category it is about. */
const CATEGORY = 'cat';

/** The field of one such entry that leaves its category out of the menu. */
const LEFT_OUT = 'hide';

/** The field of a reference to a category naming the category's row. */
const CATEGORY_ID = 'id';

/**
 * A part the server worked out for the screen to put into the menu: its kind, its fields and what stands inside it.
 * It carries no identifier, because an identifier is unique within one tree and is minted by whoever puts it there.
 */
export interface NewPart {
    readonly kind: string;
    readonly values: StoredObject;
    readonly parts: readonly NewPart[];
}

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

/**
 * Whether a group standing where this one stands can become a block of links at all.
 *
 * A link stands in a block and a block stands in a column, so a group of the bar or of a dropdown would have to
 * become items of the bar instead, which is not this screen's. The engine refuses it as well; this is the mirror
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

/** A part built from what the server answered: the part, and the counter the next identifier is minted from. */
interface Built {
    readonly part: Part;
    readonly nextId: number;
}

function build(descriptions: Descriptions, shape: NewPart, id: string, nextId: number): Built {
    const children: Part[] = [];
    let counter = nextId;
    for (const inside of shape.parts) {
        const built = build(descriptions, inside, mintedId(counter), counter + 1);
        children.push(built.part);
        counter = built.nextId;
    }

    return {
        part: {
            id,
            kind: shape.kind,
            values: shape.values,
            children,
            listsChildren: placeInside(descriptions, shape.kind, shape.values) !== null,
        },
        nextId: counter,
    };
}

/**
 * The tree with the part the server worked out in the place of `partId`, which keeps its identifier while the parts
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
    const built = build(descriptions, shape, partId, tree.nextId);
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
