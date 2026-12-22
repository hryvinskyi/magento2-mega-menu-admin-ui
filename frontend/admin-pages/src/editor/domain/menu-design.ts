/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Design of a menu, in the stored form the engine reads: how the bar is aligned and lettered, where it starts
 * for each theme family, how a submenu opens and appears, how it behaves on phones, when a panel's pictures load,
 * which submenus the page carries, the accent, and the bottom bar.
 *
 * Every key is kept, those no control of the screen shows included, so a save sends back exactly what it was read
 * with and changes only what the person changed. An empty `images` or `submenus` leaves the choice to the store's
 * own setting; an empty `hl` is the theme's own accent. Where the bar starts is kept per theme family, by the
 * family's code: a family the Design names no breakpoint for uses its own, which is why choosing a family's own
 * breakpoint leaves the family out rather than writing it down.
 *
 * Reading refuses what the engine would refuse — a choice the Design does not offer, a value of the wrong type, a
 * key the Design does not have — with the place of it, so a Design is never half read and then saved over.
 */
import { at, isFields } from './stored-values.ts';

export const ALIGNMENTS = ['center', 'left'] as const;
export const TRIGGERS = ['hover', 'click'] as const;
export const ANIMATIONS = ['fade', 'shift', 'none'] as const;
export const PHONE_SUBMENUS = ['drill', 'accordion'] as const;
/** When a panel's pictures load; empty leaves it to the store's setting. */
export const PICTURE_LOADINGS = ['', 'open', 'page'] as const;
/** Which submenus the page carries; empty leaves it to the store's setting. */
export const SUBMENU_LOADINGS = ['', 'page', 'needed'] as const;

export interface MenuDesign {
    readonly align: (typeof ALIGNMENTS)[number];
    /** Whether the bar's titles are set in capitals. */
    readonly caps: boolean;
    /** The breakpoint the bar starts at, per theme family code; a family left out uses its own. */
    readonly from: Readonly<Record<string, string>>;
    readonly trigger: (typeof TRIGGERS)[number];
    readonly anim: (typeof ANIMATIONS)[number];
    readonly mobile: (typeof PHONE_SUBMENUS)[number];
    readonly images: (typeof PICTURE_LOADINGS)[number];
    readonly submenus: (typeof SUBMENU_LOADINGS)[number];
    /** The colour of highlighted titles and badges; empty for the theme's own accent. */
    readonly hl: string;
    /** Whether phones show the bar of shortcuts at the foot of the screen. */
    readonly bottom: boolean;
}

/** The keys of the Design that hold one choice each, which is every key but the per-family breakpoints. */
export type DesignChoice = Exclude<keyof MenuDesign, 'from'>;

/** The Design of a menu nobody has designed. */
export const DEFAULT_DESIGN: MenuDesign = Object.freeze({
    align: 'center',
    caps: true,
    from: Object.freeze({}),
    trigger: 'hover',
    anim: 'fade',
    mobile: 'drill',
    images: '',
    submenus: '',
    hl: '',
    bottom: false,
});

export type ParsedDesign =
    | { readonly ok: true; readonly design: MenuDesign }
    | { readonly ok: false; readonly path: string };

type Read<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly path: string };

const choiceOf = <T extends string>(choices: readonly T[]) => (value: unknown, path: string): Read<T> => {
    const chosen = choices.find((choice) => choice === value);

    return chosen === undefined ? { ok: false, path } : { ok: true, value: chosen };
};

const flag = (value: unknown, path: string): Read<boolean> =>
    (typeof value === 'boolean' ? { ok: true, value } : { ok: false, path });

const words = (value: unknown, path: string): Read<string> =>
    (typeof value === 'string' ? { ok: true, value } : { ok: false, path });

/** The breakpoints per family; the empty list a server prints for no breakpoint is no breakpoint. */
function breakpoints(value: unknown, path: string): Read<Readonly<Record<string, string>>> {
    if (Array.isArray(value) && value.length === 0) {
        return { ok: true, value: {} };
    }
    if (!isFields(value)) {
        return { ok: false, path };
    }
    const read: Record<string, string> = {};
    for (const [family, breakpoint] of Object.entries(value)) {
        if (typeof breakpoint !== 'string') {
            return { ok: false, path: at(path, family) };
        }
        read[family] = breakpoint;
    }

    return { ok: true, value: read };
}

const readers: { readonly [K in keyof MenuDesign]: (value: unknown, path: string) => Read<MenuDesign[K]> } = {
    align: choiceOf(ALIGNMENTS),
    caps: flag,
    from: breakpoints,
    trigger: choiceOf(TRIGGERS),
    anim: choiceOf(ANIMATIONS),
    mobile: choiceOf(PHONE_SUBMENUS),
    images: choiceOf(PICTURE_LOADINGS),
    submenus: choiceOf(SUBMENU_LOADINGS),
    hl: words,
    bottom: flag,
};

const isDesignKey = (key: string): key is keyof MenuDesign => Object.hasOwn(readers, key);

/** Reads one key into the Design being read; a key that was never stored keeps its default. */
function readKey<K extends keyof MenuDesign>(
    design: MenuDesign,
    key: K,
    stored: unknown,
    path: string
): ParsedDesign {
    const read = readers[key](stored, at(path, key));

    return read.ok ? { ok: true, design: { ...design, [key]: read.value } } : { ok: false, path: read.path };
}

/** The Design read from its stored form, or the place of the first value no Design can hold. */
export function parseDesign(value: unknown, path: string): ParsedDesign {
    if (!isFields(value)) {
        return { ok: false, path };
    }
    let parsed: ParsedDesign = { ok: true, design: DEFAULT_DESIGN };
    for (const [key, stored] of Object.entries(value)) {
        if (!isDesignKey(key)) {
            return { ok: false, path: at(path, key) };
        }
        parsed = readKey(parsed.design, key, stored, path);
        if (!parsed.ok) {
            return parsed;
        }
    }

    return parsed;
}

/** The Design with one choice changed and everything else, the per-family breakpoints included, as it was. */
export const withChoice = <K extends DesignChoice>(design: MenuDesign, key: K, value: MenuDesign[K]): MenuDesign =>
    ({ ...design, [key]: value });

/** What a theme family is to the Design: its code, and the breakpoint its own header becomes a bar at. */
export interface BarFamily {
    readonly code: string;
    readonly barFrom: string;
}

/** The breakpoint the bar starts at for a theme family: the one the Design names for it, else the family's own. */
export const barFromOf = (design: MenuDesign, family: BarFamily): string => design.from[family.code] ?? family.barFrom;

/** The Design with the bar of one theme family starting at `breakpoint`; the family's own is stored as no choice. */
export function withBarFrom(design: MenuDesign, family: BarFamily, breakpoint: string): MenuDesign {
    const others = Object.fromEntries(Object.entries(design.from).filter(([code]) => code !== family.code));

    return {
        ...design,
        from: breakpoint === family.barFrom ? others : { ...others, [family.code]: breakpoint },
    };
}

/** Whether two Designs are the same Design: every choice, and the breakpoint of every family. */
export function sameDesign(one: MenuDesign, other: MenuDesign): boolean {
    const families = Object.keys(one.from);
    const sameFrom = families.length === Object.keys(other.from).length
        && families.every((family) => one.from[family] === other.from[family]);

    return sameFrom
        && one.align === other.align
        && one.caps === other.caps
        && one.trigger === other.trigger
        && one.anim === other.anim
        && one.mobile === other.mobile
        && one.images === other.images
        && one.submenus === other.submenus
        && one.hl === other.hl
        && one.bottom === other.bottom;
}
