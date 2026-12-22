/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The lists of a panel: the columns a panel holds and the blocks a column holds, and what a screen needs to add to
 * them.
 *
 * A part offers what the descriptions say may stand where its parts stand, so a kind
 * another module brings is offered the moment its description says it stands in a column. What may stand where, and
 * what a new part starts with, stays the model's: these functions say which part, which kinds and which place the
 * screen asks the model about, and the model answers.
 */
import type { Catalogue, CatalogueCategory } from './catalogue-rows.ts';
import { CATEGORY_GROUP_KIND } from './category-group.ts';
import { widthLeft } from './column-widths.ts';
import { placeInside } from './containment.ts';
import { DEFAULT_STORE_VIEW, isComplete, isObject } from './field-values.ts';
import { fieldOf, partKind, type Descriptions, type FieldDescription, type KindDescription, type Place } from './kind-descriptions.ts';
import { categoryReference, isBranch } from './link-target.ts';
import { CATEGORY_REFERENCE_KIND } from './reference-kinds.ts';
import { REFERENCE_KIND_FIELD, type StoredObject, type StoredValue } from './stored-values.ts';
import { opensTabs, tabCategories } from './tab-source.ts';
import { locate, type Part } from './tree.ts';
import type { Insertion } from './tree-moves.ts';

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

/**
 * A new part of `kind`, holding `values` beside what the kind starts with, to put after everything `holderId` holds;
 * null when the tree has no such part.
 */
export function appendInsertion(
    parts: readonly Part[],
    holderId: string,
    kind: string,
    values: StoredObject = {}
): Insertion | null {
    const holder = locate(parts, holderId);

    return holder === null ? null : { kind, parentId: holderId, index: holder.part.children.length, values };
}

/**
 * What the required references of a new part of `kind` inside `holderId` lead to: the thing the nearest part above it
 * leads to, when the reference accepts that kind of thing — a block added under an item linked to a category shows
 * that category. A reference nothing above leads to keeps what the kind starts it with.
 */
export function referencesFromAbove(
    descriptions: Descriptions,
    parts: readonly Part[],
    holderId: string,
    kind: KindDescription
): StoredObject {
    const found: Record<string, StoredValue> = {};
    for (const field of kind.fields) {
        if (field.type !== 'reference' || !field.required) {
            continue;
        }
        const led = ledFromAbove(descriptions, parts, holderId, field);
        if (led !== undefined) {
            found[field.name] = led;
        }
    }

    return found;
}

/** The first thing a part from `partId` up leads to that `field` accepts; undefined when none does. */
function ledFromAbove(
    descriptions: Descriptions,
    parts: readonly Part[],
    partId: string | null,
    field: FieldDescription
): StoredValue | undefined {
    let at = partId === null ? null : locate(parts, partId);
    while (at !== null) {
        if (field.referenceKinds.includes('tab') && opensTabs(descriptions, at.part)) {
            return { k: 'tab' };
        }
        const own = partKind(descriptions, at.part.kind);
        for (const leading of own?.fields ?? []) {
            const value = at.part.values[leading.name];
            if (leading.type === 'reference' && isComplete(descriptions, field, value)) {
                return value;
            }
        }
        at = at.parentId === null ? null : locate(parts, at.parentId);
    }

    return undefined;
}

/**
 * The required fields a new part of a kind is not whole in from its starting values alone: what the person must
 * choose before such a part can be added, since the menu never holds a part it could not save.
 */
export function unstartedFields(
    descriptions: Descriptions,
    kind: KindDescription,
    supplied: StoredObject = {}
): readonly FieldDescription[] {
    return kind.fields.filter(
        (field) => field.required && !isComplete(descriptions, field,
            Object.hasOwn(supplied, field.name) ? supplied[field.name] : kind.startingValues[field.name])
    );
}

/** The attribute a block of filters starts with where the shop has it, since it is the one drawn as swatches. */
const COLOUR_ATTRIBUTE = 'color';

type Defaults = (catalogue: Catalogue) => StoredObject;
const catalogueDefaults: ReadonlyMap<string, Defaults> = new Map<string, Defaults>([
    ['cms.ident', ({ blocks }) => blocks?.[0] ? { ident: blocks[0].identifier } : {}],
    ['filter.attr', ({ attributes }) => {
        const first = attributes?.find((one) => one.code === COLOUR_ATTRIBUTE) ?? attributes?.[0];
        if (!first) {
            return {};
        }

        return {
            attr: first.code,
            show: first.code === COLOUR_ATTRIBUTE ? 'swatches' : 'links',
            ...(first.heading === undefined ? {} : { t: { [DEFAULT_STORE_VIEW]: first.heading } }),
        };
    }],
]);

/** The kinds of block that list what is under their category, so that one with nothing under it says nothing. */
const LISTS_SUBCATEGORIES: ReadonlySet<string> = new Set([CATEGORY_GROUP_KIND]);

/** The kinds of block that link into the page of their category, which only an active category or an open tab has. */
const NEEDS_CATEGORY_PAGE: ReadonlySet<string> = new Set(['filter']);

/** Whether a category has subcategories with something to buy in them. */
const sellsBelow = (catalogue: Catalogue, { id }: CatalogueCategory): boolean =>
    tabCategories(catalogue, categoryReference(id)).length > 0;

/** The nearest category above `below` with something to buy in its subcategories. */
function nearestAbove(catalogue: Catalogue, below: CatalogueCategory): CatalogueCategory | undefined {
    const parent = catalogue.categories.find((one) => one.id === below.parentId);

    return parent === undefined || (parent.active && sellsBelow(catalogue, parent)) ? parent : nearestAbove(catalogue, parent);
}

/** The category itself when its own page lists products, else the first below it whose page does; itself when none does. */
function listing(catalogue: Catalogue, category: CatalogueCategory): CatalogueCategory {
    const within = (one: CatalogueCategory): CatalogueCategory | undefined => {
        if (one.products > 0) {
            return one;
        }
        for (const child of catalogue.categories) {
            const found = child.active && child.parentId === one.id ? within(child) : undefined;
            if (found !== undefined) {
                return found;
            }
        }

        return undefined;
    };

    return within(category) ?? category;
}

/**
 * What the category of a new block is: the one above it. A block that lists subcategories, above a category with none,
 * takes the nearest one over that category; where nothing above names a category, it is the shop's first with something
 * to buy under it. A block that links into the page of its category goes down to one whose page lists products, as the
 * page of a landing category does not. Undefined leaves the block with what its kind starts with; null when the shop has no category such a
 * block could be about.
 */
function categoryFor(
    catalogue: Catalogue,
    parts: readonly Part[],
    holderId: string,
    kind: KindDescription,
    above: StoredValue | undefined
): StoredValue | undefined {
    const page = NEEDS_CATEGORY_PAGE.has(kind.code);
    if (isObject(above) && above[REFERENCE_KIND_FIELD] === 'tab') {
        const top = parts.find((part) => locate([part], holderId));

        return page && (!top || tabCategories(catalogue, top.values['src']).length === 0) ? null : above;
    }
    const branches = catalogue.categories.filter((one) => one.active && isBranch(catalogue, one.id));
    const own = isObject(above) && above[REFERENCE_KIND_FIELD] === CATEGORY_REFERENCE_KIND
        ? catalogue.categories.find((one) => one.id === above['id'] && one.active)
        : undefined;
    if (own !== undefined && !page && (!LISTS_SUBCATEGORIES.has(kind.code) || branches.includes(own))) {
        return above;
    }
    const first = (own && (page ? own : nearestAbove(catalogue, own)))
        ?? branches.find((one) => sellsBelow(catalogue, one)) ?? branches[0]
        ?? (page ? catalogue.categories.find((one) => one.active) : undefined);
    if (first === undefined) {
        return page ? null : above;
    }

    return categoryReference((page ? listing(catalogue, first) : first).id);
}

/** The share of its row a new column takes: what the columns before it leave, and never less than two of twelve. */
export function columnWidth(descriptions: Descriptions, parts: readonly Part[], holderId: string, kind: KindDescription): StoredObject {
    const holder = locate(parts, holderId)?.part;

    return kind.placeOfChildren !== 'column' || fieldOf(kind, 'w') === null || holder === undefined
        || listedPlaceOf(descriptions, holder) !== 'panel'
        ? {}
        : { w: widthLeft(holder.children) };
}

/**
 * What a new part of `kind` inside `holderId` starts with beside what its kind starts it with: the context it is put
 * into, then what the catalogue has for it. Without the catalogue, only what the menu itself says.
 */
export function blockDefaults(
    descriptions: Descriptions, parts: readonly Part[], holderId: string, kind: KindDescription, catalogue: Catalogue | null
): StoredObject {
    const above = referencesFromAbove(descriptions, parts, holderId, kind);
    const values: Record<string, StoredValue> = { ...columnWidth(descriptions, parts, holderId, kind), ...above };
    if (catalogue === null) {
        return NEEDS_CATEGORY_PAGE.has(kind.code) ? { ...values, ...withoutCategory(kind) } : values;
    }
    for (const field of categoryFields(kind)) {
        const category = categoryFor(catalogue, parts, holderId, kind, above[field.name]);
        if (category !== undefined) {
            values[field.name] = category;
        }
    }
    for (const field of unstartedFields(descriptions, kind, values)) {
        const fill = catalogueDefaults.get(kind.code + '.' + field.name);
        if (fill) {
            Object.assign(values, fill(catalogue));
        }
    }

    return values;
}

/** The fields that say which category a block of `kind` is about. */
const categoryFields = (kind: KindDescription): readonly FieldDescription[] =>
    kind.fields.filter((field) => field.type === 'reference' && field.required && field.referenceKinds.includes(CATEGORY_REFERENCE_KIND));

/** The same fields holding nothing, which keeps such a block from being added before the catalogue is read. */
const withoutCategory = (kind: KindDescription): StoredObject =>
    Object.fromEntries(categoryFields(kind).map((field) => [field.name, null]));
