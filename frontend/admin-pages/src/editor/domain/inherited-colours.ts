/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The colour a field of a part's own design shows while it holds none: what the part inherits from the theme family's
 * colours and from the menu's accent, which depends on where the part stands and on what it sets itself.
 */
import { hexColour } from './hex.ts';
import { valueAt } from './own-design.ts';
import type { StoredObject } from './stored-values.ts';
import type { FamilyColours } from './theme-family.ts';

/** What a part inherits its colours from. */
export interface Surface {
    /** The colours of the theme family the menu is drawn in. */
    readonly colours: FamilyColours;
    /** The accent the menu sets for itself; empty when it leaves the theme's. */
    readonly accent: string;
    /** Whether the part stands in the bar, where the header's colour is behind it. */
    readonly top: boolean;
    /** Whether the part is highlighted, which colours its title with the accent on hover. */
    readonly highlighted: boolean;
}

/** The colour the design holds at `path` when it is six hex digits; null otherwise. */
const ownColour = (design: StoredObject, path: string): string | null => {
    const held = valueAt(design, path);

    return typeof held === 'string' && hexColour(held) !== null ? held : null;
};

/** The colour behind the part: the bar's for a part in the bar, the panel's below it. */
const behind = (surface: Surface): string => (surface.top ? surface.colours.bar : surface.colours.panel);

/** The accent a highlighted part uses: the menu's when it sets one, the theme's otherwise. */
const accentOf = (surface: Surface): string => (surface.accent === '' ? surface.colours.accent : surface.accent);

/** What a title takes on hover with no colour of its own: the accent for a highlighted part, the ink otherwise. */
const hoverTitle = (design: StoredObject, surface: Surface): string =>
    ownColour(design, 'c') ?? (surface.highlighted || valueAt(design, 'c') === 'accent' ? accentOf(surface) : surface.colours.ink);

/** How each colour of a design is inherited, by the path the design keeps it at. */
const INHERITED: Readonly<Record<string, (design: StoredObject, surface: Surface) => string>> = Object.freeze({
    c: (_design, surface) => surface.colours.ink,
    bg: (_design, surface) => behind(surface),
    ch: hoverTitle,
    bgh: (design, surface) => ownColour(design, 'bg') ?? behind(surface),
    'panel.bg': (_design, surface) => surface.colours.panel,
    'h.c': (_design, surface) => surface.colours.soft,
    'l.c': (_design, surface) => surface.colours.ink,
    'l.ch': (design, surface) => ownColour(design, 'l.c') ?? surface.colours.ink,
});

/** The colour the field at `path` shows while it holds none; null for a path that has no colour to inherit. */
export function inheritedColour(path: string, design: StoredObject, surface: Surface): string | null {
    return INHERITED[path]?.(design, surface) ?? null;
}
