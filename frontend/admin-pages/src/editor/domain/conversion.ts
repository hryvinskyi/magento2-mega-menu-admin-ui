/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a change took apart, for the screen to say and to offer to take back: every such change goes through at once,
 * and only its own words tell a person what the menu lost by it.
 */
import type { Part, Tree } from './tree.ts';

interface Conversions {
    /** A part was deleted, with everything inside it. */
    deleted: { readonly part: Part };
    /** Another submenu was chosen for an item, and it cannot hold these parts, each with everything inside it. */
    takenOut: { readonly partId: string; readonly parts: readonly Part[] };
    /** A group became one block of links. */
    links: { readonly count: number };
    /** A group became items. */
    items: { readonly count: number };
    /** A group was given another category, and what was set for this many subcategories of the old one went with it. */
    settings: { readonly count: number };
}

export type ConversionKind = keyof Conversions;

export type Conversion<K extends ConversionKind = ConversionKind> =
    { [P in K]: { readonly kind: P } & Conversions[P] }[K];

/** A change that took something apart, with the menu as it was before it. */
export interface Converted {
    readonly previous: Tree;
    readonly made: Conversion;
}
