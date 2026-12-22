/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The categories a group of subcategories brings into the menu, as the shop's catalogue and the group's own fields
 * say: the category it is over (a category, or the top of the catalogue), what it leaves out, the order it lists the
 * rest in and how many it shows.
 *
 * It is the screen's mirror of what the engine prints, worked from the catalogue the screen already has, so the tree
 * can say what a group holds without asking the server about each one.
 */
import type { Catalogue, CatalogueCategory } from './catalogue-rows.ts';
import { CATEGORY_GROUP_KIND } from './category-group.ts';
import type { Descriptions } from './kind-descriptions.ts';
import { isObject } from './field-values.ts';
import { leadingReferenceOf } from './part-title.ts';
import { CATEGORY_REFERENCE_KIND } from './reference-kinds.ts';
import { REFERENCE_KIND_FIELD, type StoredObject, type StoredValue } from './stored-values.ts';
import type { Part } from './tree.ts';

/** The group is over whatever category a tab of the menu is on, which only a tab has; elsewhere it brings none. */
const TAB_ROOT = 'tab';

/** The orders a group lists its categories in, besides the catalogue's own. */
const BY_NAME = 'name';
const BY_COUNT = 'count';

/** One category a group brings, named as the group names it. */
export interface GroupCategory {
    readonly id: number;
    /** The title the group typed for it, else the name the catalogue gives it. */
    readonly name: string;
    readonly products: number;
    /** How many subcategories the catalogue holds under it. */
    readonly below: number;
}

export function overrideOf(group: Part, categoryId: number): StoredObject | null {
    const held = group.values['ov'];
    if (!Array.isArray(held)) {
        return null;
    }
    const found = held.find((entry) => {
        if (!isObject(entry)) {
            return false;
        }
        const reference = entry['cat'];

        return isObject(reference) && reference[REFERENCE_KIND_FIELD] === CATEGORY_REFERENCE_KIND && reference['id'] === categoryId;
    });

    return found !== undefined && isObject(found) ? found : null;
}

/** The title typed for a category: the one in the default wording, else the first there is; null when none. */
export function typedFor(override: StoredObject | null, view?: string): string | null {
    const titles = override?.['t'];
    if (!isObject(titles)) {
        return null;
    }
    const written = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

    if (view !== undefined) {
        return written(titles[view]) ?? written(titles['*']);
    }

    return written(titles['*']) ?? Object.values(titles).map(written).find((title) => title !== null) ?? null;
}

/**
 * The categories of the catalogue that stand directly under what a reference is over — a category, or the top of the
 * catalogue for anything else — in the catalogue's order. A tab of the menu stands under nothing the catalogue knows.
 */
export function categoriesUnder(catalogue: Catalogue, root: StoredValue | undefined): readonly CatalogueCategory[] {
    if (isObject(root) && root[REFERENCE_KIND_FIELD] === CATEGORY_REFERENCE_KIND && typeof root['id'] === 'number') {
        const parentId = root['id'];

        return catalogue.categories.filter((category) => category.parentId === parentId);
    }
    if (isObject(root) && root[REFERENCE_KIND_FIELD] === TAB_ROOT) {
        return [];
    }
    const listed = new Set(catalogue.categories.map((category) => category.id));

    return catalogue.categories.filter((category) => !listed.has(category.parentId));
}

export function groupExclusion(category: CatalogueCategory, hideEmpty: boolean): string {
    if (!category.active || category.included === false) {
        return 'notInMenus';
    }

    return hideEmpty && !category.tabEligible ? 'nothingToBuy' : '';
}

/**
 * The categories `group` brings, in the order it lists them.
 *
 * @param used The categories an item standing beside the group leads to, which a group that takes only the rest leaves out.
 * @param reasons Server exclusions apply to direct children after the full catalogue establishes their depth.
 */
export function categoriesOfGroup(
    catalogue: Catalogue,
    group: Part,
    used: readonly number[],
    view?: string,
    reasons?: ReadonlyMap<number, string>
): readonly GroupCategory[] {
    const leavesOutUsed = group.values['rest'] === true;
    const leavesOutEmpty = group.values['hideEmpty'] === true;
    const eligible = (category: CatalogueCategory) => !reasons?.get(category.id) && !groupExclusion(category, leavesOutEmpty)
        && !(leavesOutUsed && used.includes(category.id)) && overrideOf(group, category.id)?.['hide'] !== true;
    const brought = categoriesUnder(catalogue, group.values['root'])
        .filter(eligible)
        .map((category): GroupCategory => ({
            id: category.id,
            name: typedFor(overrideOf(group, category.id), view) ?? category.name,
            products: category.products,
            below: catalogue.categories.filter((below) => below.parentId === category.id && eligible(below)).length,
        }));
    const order = group.values['sort'];
    if (order === BY_NAME) {
        brought.sort((a, b) => a.name.localeCompare(b.name));
    } else if (order === BY_COUNT) {
        brought.sort((a, b) => b.products - a.products);
    }
    const limit = group.values['max'];

    return typeof limit === 'number' && limit > 0 ? brought.slice(0, limit) : brought;
}

/**
 * Whether a group takes in only what the items beside it leave. While none of them leads to a category, the group
 * holds everything it is over, whatever its own field says.
 */
export function takesTheRest(descriptions: Descriptions, beside: readonly Part[], group: Part): boolean {
    return group.values['rest'] === true && categoriesUsedBy(descriptions, beside).length > 0;
}

/** The categories the items among `parts` lead to; a group leads nowhere, whatever it is over. */
export function categoriesUsedBy(descriptions: Descriptions, parts: readonly Part[]): readonly number[] {
    return parts.flatMap((part): readonly number[] => {
        if (part.kind === CATEGORY_GROUP_KIND) {
            return [];
        }
        const lead = leadingReferenceOf(descriptions, part);
        const id = lead?.['id'];

        return lead?.[REFERENCE_KIND_FIELD] === CATEGORY_REFERENCE_KIND && typeof id === 'number' ? [id] : [];
    });
}
