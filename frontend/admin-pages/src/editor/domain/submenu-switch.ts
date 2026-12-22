/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The submenu of an item changed for another. The change goes through at once: what the item holds stays where the new
 * submenu can hold it, what it cannot hold leaves the menu, and an item left with nothing gets what the new submenu
 * starts with. What left is told apart afterwards, so the screen can name it and take the whole change back.
 */
import type { Catalogue } from './catalogue-rows.ts';
import { placeInside, placeUnder, standingRefusal, subtreeRefusal, submenuUnder } from './containment.ts';
import { isObject } from './field-values.ts';
import { categoryReference, firstTarget } from './link-target.ts';
import { fieldOf, partKind, submenuShape, type Descriptions, type SubmenuDescription } from './kind-descriptions.ts';
import { buildParts, type NewPart } from './part-shape.ts';
import { leadingKindOf } from './part-title.ts';
import { CATEGORY_REFERENCE_KIND, NO_REFERENCE_KIND } from './reference-kinds.ts';
import { REFERENCE_KIND_FIELD, type StoredObject } from './stored-values.ts';
import { startOf } from './submenu-start.ts';
import { tabCategories } from './tab-source.ts';
import { changed, refused, type Change } from './tree-changes.ts';
import { locate, replacePart, type Part, type Tree } from './tree.ts';

/** A submenu chosen for an item: the fields that make it so, and what stands in it when nothing the item holds can. */
export interface SubmenuChoice {
    readonly values: StoredObject;
    readonly start: readonly NewPart[];
}

/** The whole catalogue, which stands over the top level. */
const WHOLE_CATALOGUE: StoredObject = { [REFERENCE_KIND_FIELD]: 'root' };

/** The category an item is about, when it leads to one. */
function categoryOf(descriptions: Descriptions, item: Part): StoredObject | null {
    const kind = partKind(descriptions, item.kind);
    const field = kind?.fields.find((one) => one.type === 'reference' && one.required);
    const held = field === undefined ? undefined : item.values[field.name];

    return isObject(held) && held[REFERENCE_KIND_FIELD] === CATEGORY_REFERENCE_KIND ? held : null;
}

/**
 * What a submenu made from the subcategories of one category is made from: the category the item leads to when it has
 * subcategories to show, else the first that has, else the top level.
 */
function sourceFor(descriptions: Descriptions, catalogue: Catalogue | null, item: Part): StoredObject {
    const own = categoryOf(descriptions, item);
    if (catalogue === null) {
        return own ?? WHOLE_CATALOGUE;
    }
    const shows = (source: StoredObject): boolean => tabCategories(catalogue, source).length > 0;
    if (own !== null && shows(own)) {
        return own;
    }

    return catalogue.categories.map((category) => categoryReference(category.id)).find(shows) ?? WHOLE_CATALOGUE;
}

/** The fields of an item without the ones only the submenu it had needs. */
function withoutFieldsOf(values: StoredObject, had: SubmenuDescription | null, needed: readonly string[]): StoredObject {
    const gone = (had?.requiredFields ?? []).filter((name) => !needed.includes(name));

    return Object.fromEntries(Object.entries(values).filter(([name]) => !gone.includes(name)));
}

/**
 * The submenu `code` for `item`, one of the parts of the bar `bar` or standing inside one: with every field that
 * submenu needs, and leading somewhere when nothing is to open from an item that leads nowhere.
 */
export function submenuChoice(
    descriptions: Descriptions,
    catalogue: Catalogue | null,
    bar: readonly Part[],
    item: Part,
    code: string
): SubmenuChoice {
    const kind = partKind(descriptions, item.kind);
    const shape = submenuShape(descriptions, code);
    if (kind === null || kind.submenuField === null) {
        return { values: {}, start: [] };
    }
    if (shape === null) {
        return { values: { [kind.submenuField]: code }, start: [] };
    }
    const needed = shape.requiredFields.filter((name) => fieldOf(kind, name)?.type === 'reference');
    const lead = kind.fields.find((field) => field.type === 'reference' && field.required);
    const stranded = shape.placeOfChildren === null && leadingKindOf(descriptions, item) === NO_REFERENCE_KIND;
    const target = stranded && catalogue !== null ? firstTarget(descriptions, catalogue, bar, CATEGORY_REFERENCE_KIND) : null;
    const source = needed.length === 0 ? null : sourceFor(descriptions, catalogue, item);

    return {
        values: {
            [kind.submenuField]: code,
            ...(source === null ? {} : Object.fromEntries(needed.map((name) => [name, source]))),
            ...(lead === undefined || target === null ? {} : { [lead.name]: target }),
        },
        start: startOf(descriptions, catalogue, item.kind, item.values, shape),
    };
}

/** Whether what stands in a submenu is made for it alone: one made from a source of its own repeats what it holds. */
const madeForItself = (shape: SubmenuDescription | null): boolean => shape !== null && shape.requiredFields.length > 0;

/** The tree with the submenu of `partId` changed to `choice`; refused only where that submenu does not open at all. */
export function switchSubmenu(tree: Tree, descriptions: Descriptions, partId: string, choice: SubmenuChoice): Change {
    const located = locate(tree.parts, partId);
    if (located === null) {
        return refused({ code: 'no-such-part', partId });
    }
    const { part, parentId } = located;
    const kind = partKind(descriptions, part.kind);
    if (kind === null) {
        return refused({ code: 'kind-not-described', kind: part.kind });
    }
    const under = placeUnder(descriptions, tree.parts, parentId);
    if (!under.ok) {
        return refused(under.refusal);
    }
    const had = submenuUnder(descriptions, kind, part.values);
    const has = submenuUnder(descriptions, kind, { ...part.values, ...choice.values });
    if (had !== null && had === has) {
        return changed(tree);
    }
    const values = { ...withoutFieldsOf(part.values, had, has?.requiredFields ?? []), ...choice.values };
    const standing = standingRefusal(descriptions, { ...part, values }, under.place, under.depth);
    if (standing !== null) {
        return refused(standing);
    }
    const inside = placeInside(descriptions, part.kind, values);
    const kept = inside === null || madeForItself(had) || madeForItself(has)
        ? []
        : part.children.filter((child) => subtreeRefusal(descriptions, child, inside, under.depth + 1) === null);
    const started = buildParts(descriptions, kept.length > 0 ? [] : choice.start, tree.nextId);

    return changed({
        ...tree,
        parts: replacePart(tree.parts, {
            ...part,
            values,
            children: [...kept, ...started.parts],
            listsChildren: inside !== null,
        }),
        revision: tree.revision + 1,
        nextId: started.nextId,
    });
}

/** The parts `partId` held in `from` that are not in `to` any more, each standing for everything inside it. */
export function takenOut(from: Tree, to: Tree, partId: string): readonly Part[] {
    const held = locate(from.parts, partId)?.part.children ?? [];

    return held.filter((part) => locate(to.parts, part.id) === null);
}
