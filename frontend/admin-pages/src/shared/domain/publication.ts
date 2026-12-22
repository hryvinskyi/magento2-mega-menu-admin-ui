/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { WordedMoment } from './menu-versions.ts';
import { isFields } from './stored-values.ts';
import type { Part, Tree } from './tree.ts';

/** A menu as another one names it: by id and by name. */
export interface NamedMenu {
    readonly id: number;
    readonly name: string;
}

/** A store view whose header a publish of this menu would show it in, and the menu that holds that header now. */
export interface HeaderTakeover {
    readonly storeId: number;
    /** The menu that loses the header; null when no menu holds it. */
    readonly heldBy: NamedMenu | null;
}

/** Where a menu is shown, among the store views the page names. */
export interface Reach {
    readonly placement: { readonly place: string; readonly storeIds: readonly number[] };
    readonly stores: readonly { readonly id: number; readonly name: string }[];
}

/** The names of the store views with these identifiers, in the order the shop lists them. */
export const servedNames = (stores: Reach['stores'], storeIds: readonly number[]): string[] =>
    stores.filter(({ id }) => storeIds.includes(id)).map(({ name }) => name);

/** A standing request to publish the draft: who asked, when, and whether that is the admin on the page. */
export interface AskedPublish {
    readonly by: string;
    readonly on: WordedMoment;
    readonly mine: boolean;
}

const CATALOGUE = 'cats';
const ENTRY = 'item';

/** The catalogue as a new menu starts with it, which is what the theme's own menu shows. */
function showsTheCatalogue({ kind, values }: Part): boolean {
    const { root, rest, depth, sort, hideEmpty, ov } = values;

    return kind === CATALOGUE && isFields(root) && root['k'] === 'root' && rest === true && depth === 2
        && sort === 'pos' && hideEmpty === true && (!isFields(ov) || Object.keys(ov).length === 0);
}

/**
 * What a first publish makes live, with its count; null when nobody can say how many entries that is, because a group
 * of the bar fills itself or the shop's categories were not counted.
 */
export function firstPublish(tree: Tree, topCategories: number | null): { key: string; count: number } | null {
    const [first, ...others] = tree.parts;
    if (first && !others.length && showsTheCatalogue(first)) {
        return topCategories === null ? null : { key: 'schedule.initial', count: topCategories };
    }

    return first && tree.parts.every(part => part.kind === ENTRY)
        ? { key: 'schedule.initialOwn', count: tree.parts.length } : null;
}

/** The sentence of a publish that went through: the store views it reached and the campaigns laid over the menu. */
export function publishedMessage(
    stores: readonly string[],
    campaigns: readonly string[],
    list: (names: readonly string[]) => string
): { key: string; args: (string | number)[] } {
    if (!stores.length) return { key: 'editor.publish.publishedNowhere', args: [] };
    const [only, second, third] = campaigns;
    const where = list(stores);
    if (only === undefined) return { key: 'editor.publish.published', args: [where] };
    if (second === undefined) return { key: 'editor.publish.publishedWithOne', args: [where, only] };
    return third === undefined ? { key: 'editor.publish.publishedWithBoth', args: [where] }
        : { key: 'editor.publish.publishedWithAll', args: [where, campaigns.length] };
}

/** Whether a publish changes who holds a header: it does not touch any, the menu holds its own already, or it takes one. */
export function headersChange(place: string, headers: readonly HeaderTakeover[]): 'none' | 'kept' | 'taken' {
    if (place !== 'header') return 'none';
    return headers.length ? 'taken' : 'kept';
}
