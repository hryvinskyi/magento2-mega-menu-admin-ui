/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the head of the tree says of the bar: how many entries a visitor finds in it, and how many of its parts take
 * their name from the catalogue, because nobody typed one — an item with no title that leads to a category or a page,
 * and a group of subcategories, whose rows the catalogue fills in.
 *
 * An item is one entry and a group is as many as the categories it brings. Until the catalogue is known a group is
 * counted as one entry, which is all the screen can say of it.
 */
import type { Catalogue } from './catalogue-rows.ts';
import { CATEGORY_GROUP_KIND } from './category-group.ts';
import { categoriesOfGroup, categoriesUsedBy } from './group-categories.ts';
import type { Descriptions } from './kind-descriptions.ts';
import { leadingKindOf, typedTitleOf } from './part-title.ts';
import { CATEGORY_REFERENCE_KIND, PAGE_REFERENCE_KIND } from './reference-kinds.ts';
import type { Part } from './tree.ts';

export interface BarSummary {
    /** The entries of the bar: each item once, whatever stands inside it, and each category a group brings. */
    readonly inBar: number;
    /** How many of its parts take their name from the catalogue. */
    readonly following: number;
    /** Whether every part of a bar that holds any takes its name from the catalogue. */
    readonly allFollow: boolean;
    /** Whether the bar is nothing but groups of subcategories: the menu the theme shows, as the module wrote it. */
    readonly onlyGroups: boolean;
}

const NAMED_BY_THE_CATALOGUE: readonly string[] = Object.freeze([CATEGORY_REFERENCE_KIND, PAGE_REFERENCE_KIND]);

function followsCatalogue(descriptions: Descriptions, part: Part, view: string | null): boolean {
    if (part.kind === CATEGORY_GROUP_KIND) {
        return true;
    }
    const leads = leadingKindOf(descriptions, part);

    return typedTitleOf(descriptions, part, view) === null && leads !== null && NAMED_BY_THE_CATALOGUE.includes(leads);
}

export function barSummary(
    descriptions: Descriptions,
    bar: readonly Part[],
    catalogue: Catalogue | null,
    view: string | null = null
): BarSummary {
    const used = categoriesUsedBy(descriptions, bar);
    const entriesOf = (part: Part): number =>
        part.kind === CATEGORY_GROUP_KIND && catalogue !== null ? categoriesOfGroup(catalogue, part, used).length : 1;
    const following = bar.filter((part) => followsCatalogue(descriptions, part, view)).length;

    return {
        inBar: bar.reduce((entries, part) => entries + entriesOf(part), 0),
        following,
        allFollow: bar.length > 0 && following === bar.length,
        onlyGroups: bar.length > 0 && bar.every((part) => part.kind === CATEGORY_GROUP_KIND),
    };
}
