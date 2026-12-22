/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Catalogue, CatalogueCategory } from './catalogue-rows.ts';
import { LEFT_OUT_BY_HAND } from './category-group.ts';
import { categoriesOfGroup, categoriesUnder, categoriesUsedBy, groupExclusion, overrideOf, typedFor } from './group-categories.ts';
import type { Descriptions } from './kind-descriptions.ts';
import type { NewPart } from './part-shape.ts';
import type { StoredObject, StoredValue } from './stored-values.ts';
import type { Part } from './tree.ts';

/** Why a group of what the bar has no item for leaves a category out: it is not one of that group at all. */
const HAS_ITEM = 'hasItemOfItsOwn';

export interface InspectedCategory {
    readonly category: CatalogueCategory;
    readonly title: string;
    readonly own: StoredObject | null;
    readonly reason: string;
}

export function inspectedGroup(
    descriptions: Descriptions, parts: readonly Part[], part: Part, catalogue: Catalogue, root: StoredValue | undefined,
    view: string, reasons: ReadonlyMap<number, string>
) {
    const group = root === undefined ? part : { ...part, values: { ...part.values, root } };
    const used = categoriesUsedBy(descriptions, parts);
    const printed = categoriesOfGroup(catalogue, group, used, view, reasons);
    const positions = new Map(printed.map((entry, index) => [entry.id, index]));
    const entries = categoriesUnder(catalogue, root).map((category): InspectedCategory => {
        const own = overrideOf(part, category.id);
        const title = typedFor(own, view) ?? category.name;
        const reason = (): string => {
            if (own?.['hide']) {
                return LEFT_OUT_BY_HAND;
            }
            const excluded = groupExclusion(category, part.values['hideEmpty'] === true) || reasons.get(category.id);
            if (excluded) {
                return excluded;
            }
            if (part.values['rest'] && used.includes(category.id)) {
                return HAS_ITEM;
            }

            return positions.has(category.id) ? '' : 'beyondTheLimit';
        };

        return { category, title, own, reason: reason() };
    });
    const listed = part.values['rest'] ? entries.filter(({ reason }) => reason !== HAS_ITEM) : entries;
    const included = listed.filter((entry) => !entry.reason);
    included.sort((a, b) => (positions.get(a.category.id) ?? Infinity) - (positions.get(b.category.id) ?? Infinity));

    return { entries: listed, included };
}

function linkValues({ category, own }: InspectedCategory): StoredObject {
    return {
        link: { k: 'cat', id: category.id },
        ...(own?.['t'] ? { t: own['t'] } : {}),
        ...(own?.['badge'] ? { badge: own['badge'] } : {}),
    };
}

function groupSettings(group: Part, fields: readonly string[]): StoredObject {
    return Object.fromEntries(Object.entries(group.values).filter(([field]) => fields.includes(field)));
}

/** The storefront's own words of the link that ends a block; null while the shop has not said them. */
export const wholeCategoryLink = (catalogue: Catalogue, category: CatalogueCategory | undefined): string | null =>
    catalogue.categoryLink === undefined || category === undefined
        ? null
        : catalogue.categoryLink.replace('%1', () => category.name);

export function groupLinks(group: Part, entries: readonly InspectedCategory[]): NewPart {
    return {
        kind: 'links',
        values: groupSettings(group, ['t', 'cond', 'hide', 'ds']),
        parts: entries.map((entry) => ({ kind: 'link', values: linkValues(entry), parts: [] })),
    };
}

export function groupItems(group: Part, catalogue: Catalogue, entries: readonly InspectedCategory[]): readonly NewPart[] {
    const settings = groupSettings(group, ['cond', 'hide', 'ds']);
    return entries.map((entry) => {
        const root = { k: 'cat', id: entry.category.id };
        const dropdown = group.values['depth'] === 2 && categoriesUnder(catalogue, root).some(one => !groupExclusion(one, true));

        return {
            kind: 'item',
            values: { ...settings, ...linkValues(entry), sub: dropdown ? 'drop' : 'none' },
            parts: dropdown ? [{ kind: 'cats', values: { root, depth: 1, sort: 'pos', hideEmpty: true }, parts: [] }] : [],
        };
    });
}
