/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * An icon a part shows beside its title: which one it is, what it is drawn by, and how a person moves among many of
 * them. An icon is named by its set and its name in it; the menu's own icons are of no set, since the shop's theme
 * decides what they are drawn from.
 */

/** Which icon it is. */
export interface IconChoice {
    readonly name: string;
    /** The code of the set it was chosen from; empty for one of the menu's own. */
    readonly set: string;
}

/** An icon with the shapes it is drawn by. */
export interface DrawnIcon {
    readonly name: string;
    /** The outlines of its shapes, as SVG writes them. */
    readonly paths: readonly string[];
}

/** How the shapes of a set are filled and stroked, by the names SVG gives these attributes. */
export interface IconPaint {
    readonly fill?: string;
    readonly 'fill-rule'?: 'nonzero' | 'evenodd';
    readonly stroke?: string;
    readonly 'stroke-width'?: string;
    readonly 'stroke-linecap'?: 'butt' | 'round' | 'square';
    readonly 'stroke-linejoin'?: 'miter' | 'round' | 'bevel';
    readonly 'stroke-miterlimit'?: string;
}

/** What every icon of a set is drawn by. */
export interface IconLook {
    readonly viewBox: string;
    readonly attributes: IconPaint;
}

/** The name of an icon as a person reads it. */
export const spokenIcon = (name: string): string => name.replaceAll(/[_-]+/g, ' ');

/** Where a drawer of icons opens: a set, and the icon of it to show first, or none. */
export interface IconOpening {
    readonly set: string;
    readonly name: string | null;
}

/**
 * The set and the icon a drawer opens on for the icon a part has now. One of the menu's own is looked for by its name
 * in the first set, and so is nothing of a set that is not offered.
 */
export function openingAt(chosen: IconChoice, sets: readonly string[]): IconOpening {
    if (sets.includes(chosen.set)) {
        return { set: chosen.set, name: chosen.name };
    }

    return { set: sets[0] ?? '', name: chosen.set === '' ? chosen.name : null };
}

/** Icons laid out in rows, and the place of the one a person is on. */
export interface IconPlace {
    readonly count: number;
    readonly columns: number;
    /** Counted from 0, along the rows. */
    readonly at: number;
}

const STEPS: Readonly<Record<string, (place: IconPlace) => number>> = Object.freeze({
    ArrowRight: ({ at }: IconPlace) => at + 1,
    ArrowLeft: ({ at }: IconPlace) => at - 1,
    ArrowDown: ({ at, columns }: IconPlace) => at + columns,
    ArrowUp: ({ at, columns }: IconPlace) => at - columns,
    Home: () => 0,
    End: ({ count }: IconPlace) => count - 1,
});

/** The place a key moves to; null when the key moves nowhere from there. */
export function iconAfterKey(place: IconPlace, key: string): number | null {
    const next = STEPS[key]?.(place);

    return next === undefined || next < 0 || next >= place.count || next === place.at ? null : next;
}
