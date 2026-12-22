/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The shop's catalogue as a list a person adds from: each category named by the way down to it, so two of one name
 * are told apart, each page by its title, and each with the reference the menu holds to lead to it.
 */
import { CATEGORY_REFERENCE_KIND, PAGE_REFERENCE_KIND } from './reference-kinds.ts';
import { REFERENCE_KIND_FIELD, type StoredObject } from './stored-values.ts';

/** One category of the shop, as the store view being edited names it. */
export interface CatalogueCategory {
    readonly id: number;
    /** The category it stands under; a category above the ones listed when it stands at the top. */
    readonly parentId: number;
    readonly level: number;
    readonly name: string;
    readonly ownName: boolean;
    /** Eligibility comes from stock anywhere in the branch, independently of the displayed count. */
    readonly tabEligible?: boolean;
    /** The store's Include in Menu policy for automatic groups only. */
    readonly included?: boolean;
    readonly products: number;
    readonly url?: string;
    readonly active: boolean;
}

/** One page of the shop's content. */
export interface CataloguePage {
    readonly identifier: string;
    readonly title: string;
    readonly url?: string;
    readonly active: boolean;
}

/** Everything of the shop a menu can lead to, in the order the shop lists it: the categories level by level. */
export interface Catalogue {
    readonly blocks?: readonly { readonly identifier: string; readonly title: string }[];
    readonly attributes?: readonly {
        readonly code: string;
        readonly label: string;
        /** What a new block of its values is headed, as in “By colour”; absent from an answer that offers none. */
        readonly heading?: string;
    }[];
    /** The storefront's own words of the link to a whole category, with `%1` in the place of the category's name. */
    readonly categoryLink?: string;
    readonly categories: readonly CatalogueCategory[];
    readonly pages: readonly CataloguePage[];
}

export interface CategoryRow {
    readonly reference: StoredObject;
    /** The category's own name, which a part leading to it is called by. */
    readonly name: string;
    /** The way down to the category, from the topmost one listed. */
    readonly label: string;
    /** The category's own name, set in under the one above it: how it reads in a list of the whole catalogue. */
    readonly nested: string;
    readonly products: number;
    readonly active: boolean;
}

export interface PageRow {
    readonly reference: StoredObject;
    readonly label: string;
    readonly identifier: string;
    readonly active: boolean;
}

export interface CatalogueRows {
    readonly categories: readonly CategoryRow[];
    readonly pages: readonly PageRow[];
}

/** The rows somebody finds by `words`: those whose name holds them, a category's by any name on the way down to it. */
export function rowsMatching(rows: CatalogueRows, words: string): CatalogueRows {
    const looked = words.trim().toLocaleLowerCase();
    const named = ({ label }: CategoryRow | PageRow): boolean => label.toLocaleLowerCase().includes(looked);

    return { categories: rows.categories.filter(named), pages: rows.pages.filter(named) };
}

/** How the way down to a category reads between one category and the next. */
const ALONG = ' › ';

/** How far a category is set in for each one above it: a space as wide as the type is high. */
const SET_IN = '\u2003';

/**
 * The categories as their tree reads: each is followed by those that stand under it, and those of one category keep
 * the order the shop lists them in. A category whose holder is not listed stands at the top.
 */
function asTheirTree(categories: readonly CatalogueCategory[]): readonly CatalogueCategory[] {
    const listed = new Set(categories.map(({ id }) => id));
    const under = new Map<number | null, CatalogueCategory[]>();
    for (const category of categories) {
        const holder = listed.has(category.parentId) ? category.parentId : null;
        under.set(holder, [...under.get(holder) ?? [], category]);
    }
    const from = (holder: number | null): readonly CatalogueCategory[] =>
        (under.get(holder) ?? []).flatMap((category) => [category, ...from(category.id)]);

    return from(null);
}

export function catalogueRows(catalogue: Catalogue): CatalogueRows {
    const byId = new Map(catalogue.categories.map((category) => [category.id, category]));
    const wayDown = (category: CatalogueCategory): readonly string[] => {
        const names: string[] = [];
        const seen = new Set<number>();
        for (let at: CatalogueCategory | undefined = category; at !== undefined && !seen.has(at.id); at = byId.get(at.parentId)) {
            seen.add(at.id);
            names.unshift(at.name);
        }

        return names;
    };

    return {
        categories: asTheirTree(catalogue.categories).map((category) => {
            const names = wayDown(category);

            return {
                reference: { [REFERENCE_KIND_FIELD]: CATEGORY_REFERENCE_KIND, id: category.id },
                name: category.name,
                label: names.join(ALONG),
                nested: SET_IN.repeat(names.length - 1) + category.name,
                products: category.products,
                active: category.active,
            };
        }),
        pages: catalogue.pages.map((page) => ({
            reference: { [REFERENCE_KIND_FIELD]: PAGE_REFERENCE_KIND, id: page.identifier },
            label: page.title,
            identifier: page.identifier,
            active: page.active,
        })),
    };
}
