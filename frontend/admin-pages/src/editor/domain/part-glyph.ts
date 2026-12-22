/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The glyph a row of the tree draws for a part, and the tone it draws it in.
 *
 * A part that opens a submenu is an item of the bar, and it is drawn by what it leads to: a category, a page of the
 * shop, an address, or nothing. Any other part is drawn by the glyph its kind names. A kind whose parts the shop
 * fills in by itself is drawn in the accent's tone, so a row nobody typed reads differently from one somebody did.
 */
import { CATEGORY_GROUP_KIND } from './category-group.ts';
import { glyphOf, partKind, type Descriptions } from './kind-descriptions.ts';
import { leadingKindOf } from './part-title.ts';
import type { Part } from './tree.ts';

/** What a row draws for a part. */
export interface PartGlyph {
    /** The glyph's name; empty for a kind that names none and for a kind nobody described. */
    readonly name: string;
    /** Whether the glyph is drawn in the accent's tone. */
    readonly accent: boolean;
}

/** The glyph of each kind of reference an item may lead by; a kind of reference not listed leaves the item its own. */
const LEADING_GLYPHS: Readonly<Record<string, string>> = Object.freeze({
    cat: 'folder',
    cms: 'article',
    url: 'link',
    none: 'label',
});

/** The glyph of what a reference of this kind leads to; empty for a kind of reference with none. */
export const referenceGlyph = (code: string): string => LEADING_GLYPHS[code] ?? '';

/** The kinds of part the shop fills in by itself, whatever anybody typed. */
const FILLED_IN_KINDS: readonly string[] = Object.freeze([CATEGORY_GROUP_KIND, 'filter']);

export function partGlyph(descriptions: Descriptions, part: Part): PartGlyph {
    const kind = partKind(descriptions, part.kind);
    if (kind === null) {
        return { name: '', accent: false };
    }
    const led = kind.submenuField === null ? null : leadingKindOf(descriptions, part);

    return {
        name: (led === null ? undefined : LEADING_GLYPHS[led]) ?? glyphOf(kind),
        accent: FILLED_IN_KINDS.includes(part.kind),
    };
}
