/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** The categories a setting offers to choose from, by what is made from the one chosen. */
import { catalogueRows, type Catalogue } from './catalogue-rows.ts';
import { isObject } from './field-values.ts';
import { isBranch } from './link-target.ts';
import { REFERENCE_KIND_FIELD, type StoredObject, type StoredValue } from './stored-values.ts';
import { tabCategories } from './tab-source.ts';

export interface CategoryChoice {
    readonly reference: StoredObject;
    /** The category's own name; null for the catalogue's top level. */
    readonly name: string | null;
    /** The name as a list of the catalogue shows it, set in under the category above; null for the top level. */
    readonly nested: string | null;
    readonly active: boolean;
}

interface Offer {
    /** Whether the catalogue's top level can be chosen as well. */
    readonly top: boolean;
    readonly offers: (catalogue: Catalogue, choice: CategoryChoice) => boolean;
}

const lists = (catalogue: Catalogue, { reference }: CategoryChoice): boolean => isBranch(catalogue, Number(reference['id']));

const OFFERS = {
    /** A group in a column lists the subcategories under its own heading. */
    group: { top: false, offers: lists },
    /** A group of the bar or of a dropdown may also hold the catalogue's top level. */
    barGroup: { top: true, offers: lists },
    /** Tabs are made from the subcategories that make one. */
    tabs: { top: false, offers: (catalogue, { reference }) => tabCategories(catalogue, reference).length > 0 },
    /** Products are those of any category. */
    products: { top: false, offers: () => true },
    /** A block of links into a category's page needs one that has a page. */
    page: { top: false, offers: (_catalogue, { active }) => active },
} as const satisfies Record<string, Offer>;

export type CategoryUse = keyof typeof OFFERS;

const TOP: CategoryChoice = Object.freeze({ reference: { [REFERENCE_KIND_FIELD]: 'root' }, name: null, nested: null, active: true });

const same = (one: StoredObject, held: StoredValue | undefined): boolean =>
    isObject(held) && one[REFERENCE_KIND_FIELD] === held[REFERENCE_KIND_FIELD] && one['id'] === held['id'];

/** The categories offered for `use`, in the catalogue's order, with the one that is held whatever it is by now. */
export function categoryChoices(catalogue: Catalogue, use: CategoryUse, held: StoredValue | undefined): readonly CategoryChoice[] {
    const { top, offers }: Offer = OFFERS[use];

    return [TOP, ...catalogueRows(catalogue).categories]
        .filter((choice) => same(choice.reference, held) || (choice === TOP ? top : offers(catalogue, choice)));
}
