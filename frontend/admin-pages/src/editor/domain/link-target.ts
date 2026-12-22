/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The things of the shop a part starts out leading to when a person has only said what sort of thing it is to be: the
 * first one the bar has no item for yet, so that choosing the sort is already a menu that works.
 */
import type { Catalogue, CatalogueCategory } from './catalogue-rows.ts';
import { categoriesUnder } from './group-categories.ts';
import type { Descriptions } from './kind-descriptions.ts';
import { leadingReferenceOf } from './part-title.ts';
import { CATEGORY_REFERENCE_KIND, PAGE_REFERENCE_KIND } from './reference-kinds.ts';
import { REFERENCE_KIND_FIELD, sameStored, type StoredObject } from './stored-values.ts';
import type { Part } from './tree.ts';

/** A reference to one category. */
export const categoryReference = (id: number): StoredObject => ({ [REFERENCE_KIND_FIELD]: CATEGORY_REFERENCE_KIND, id });

/** Whether a category has subcategories a menu can list. */
export const isBranch = (catalogue: Catalogue, id: number): boolean =>
    categoriesUnder(catalogue, categoryReference(id)).some((category) => category.active);

/** The categories a link may lead to: the top level first, because that is what a bar is made of. */
function categories(catalogue: Catalogue): readonly StoredObject[] {
    const top = categoriesUnder(catalogue, undefined);
    const ordered: readonly CatalogueCategory[] = [...top, ...catalogue.categories.filter((category) => !top.includes(category))];

    return ordered.filter((category) => category.active).map((category) => categoryReference(category.id));
}

const pages = (catalogue: Catalogue): readonly StoredObject[] =>
    catalogue.pages.filter((page) => page.active).map((page) => ({ [REFERENCE_KIND_FIELD]: PAGE_REFERENCE_KIND, id: page.identifier }));

const targets: ReadonlyMap<string, (catalogue: Catalogue) => readonly StoredObject[]> = new Map([
    [CATEGORY_REFERENCE_KIND, categories],
    [PAGE_REFERENCE_KIND, pages],
]);

/**
 * The first thing of the kind `code` that no item of the bar leads to, or the first of all when each has one; null
 * for a kind that names nothing of the shop, and in a shop that has nothing of it.
 */
export function firstTarget(
    descriptions: Descriptions,
    catalogue: Catalogue,
    bar: readonly Part[],
    code: string
): StoredObject | null {
    const offered = targets.get(code)?.(catalogue) ?? [];
    const led = bar.flatMap((item) => leadingReferenceOf(descriptions, item) ?? []);

    return offered.find((target) => !led.some((held) => sameStored(held, target))) ?? offered[0] ?? null;
}
