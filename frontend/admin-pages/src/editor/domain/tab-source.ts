/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The tabs an item opens when its submenu is a tab for each subcategory of a category: which category they are made
 * from, and how many the catalogue makes of it now.
 */
import type { Catalogue } from './catalogue-rows.ts';
import { isObject } from './field-values.ts';
import { categoriesUnder } from './group-categories.ts';
import { partKind, type Descriptions } from './kind-descriptions.ts';
import { CATEGORY_REFERENCE_KIND } from './reference-kinds.ts';
import { REFERENCE_KIND_FIELD, type StoredValue } from './stored-values.ts';
import { heldShape } from './submenu-choice.ts';
import type { Part } from './tree.ts';

/** The shape of submenu that opens a tab for each subcategory of a category. */
const TABS_SHAPE = 'tabs';

/** The field of an item that names the category its tabs are made from. */
const TAB_SOURCE_FIELD = 'src';

/** The tabs an item opens: made from a category, named, or from the top level of the store view's catalogue. */
export type TabSource =
    | { readonly kind: 'category'; readonly name: string; readonly count: number }
    | { readonly kind: 'top'; readonly count: number };

/** Whether the item's submenu is a tab for each subcategory of a category. */
export function opensTabs(descriptions: Descriptions, part: Part): boolean {
    const kind = partKind(descriptions, part.kind);

    return kind !== null && heldShape(kind, part.values) === TABS_SHAPE;
}

/** Only children of a resolved source can supply tabs. Menu inclusion is specific to automatic groups. */
export function tabCategories(catalogue: Catalogue, source: StoredValue | undefined) {
    if (!isObject(source)) {
        return [];
    }
    const category = source[REFERENCE_KIND_FIELD] === CATEGORY_REFERENCE_KIND
        && catalogue.categories.some(one => one.id === source['id'] && one.active);
    if (!category && source[REFERENCE_KIND_FIELD] !== 'root') {
        return [];
    }

    return categoriesUnder(catalogue, source).filter(child => child.active && child.tabEligible);
}

/**
 * The tabs the item opens, counted under what they are made from; a category
 * the catalogue does not hold is named by its number and makes none. Null for an item that opens anything else.
 */
export function tabsOf(descriptions: Descriptions, catalogue: Catalogue, part: Part): TabSource | null {
    if (!opensTabs(descriptions, part)) {
        return null;
    }
    const source = part.values[TAB_SOURCE_FIELD];
    const count = tabCategories(catalogue, source).length;
    if (!isObject(source) || source[REFERENCE_KIND_FIELD] !== CATEGORY_REFERENCE_KIND || typeof source['id'] !== 'number') {
        return { kind: 'top', count };
    }
    const id = source['id'];

    return { kind: 'category', name: catalogue.categories.find((category) => category.id === id)?.name ?? String(id), count };
}
