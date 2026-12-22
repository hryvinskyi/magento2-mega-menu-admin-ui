/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A family of storefront themes as the storefront registers it: its breakpoints, the one its own header switches
 * from the drawer to the bar at, and the colours its header is drawn in. A store view's theme belongs to one family
 * or to none; the Design keeps where the bar starts per family, since the breakpoints of one mean nothing in another.
 */

/** A screen width a theme lays itself out for, by the name the theme gives it. */
export interface Breakpoint {
    readonly name: string;
    readonly width: number;
}

/** The colours of the family's header, each a # and six hex digits. */
export interface FamilyColours {
    readonly ink: string;
    readonly bar: string;
    readonly panel: string;
    readonly soft: string;
    readonly accent: string;
}

export interface BarType {
    readonly fontFamily: string;
    readonly fontUrl: string | null;
    readonly openMark: string;
    readonly outsideMark: string;
    readonly weight: number;
    readonly size: number;
    readonly capsSize: number;
    readonly letterSpacing: number;
    readonly capsLetterSpacing: number;
    readonly gap: number;
    readonly toggleWidth: number;
    readonly openMarkGap: number;
    readonly outsideMarkGap: number;
    readonly badgeBase: number;
    readonly badgeSize: number;
    readonly badgeWeight: number;
    readonly badgeLetterSpacing: number;
    readonly maxWidth: number;
    readonly sideRoom: number;
}

export interface ThemeFamily {
    /** The family's code, which is also the key the Design keeps its bar's breakpoint under. */
    readonly code: string;
    /** What the family is called on the screen; translated by the server. */
    readonly label: string;
    readonly breakpoints: readonly Breakpoint[];
    /** The name of the breakpoint the family's own header becomes a bar at. */
    readonly barFrom: string;
    readonly colours: FamilyColours;
    readonly barType?: BarType;
}

/** The narrowest and the widest screen a menu may start to be a bar on. */
const BAR_WIDTHS = Object.freeze({ from: 768, to: 1280 });

/**
 * The breakpoints a menu of this family may start to be a bar from: those from 768 to 1280 px, in the family's
 * order, with the family's own among them wherever it lies, since it is what a Design that chooses none uses.
 */
export const barBreakpoints = (family: ThemeFamily): readonly Breakpoint[] => family.breakpoints.filter(
    (point) => point.name === family.barFrom || (point.width >= BAR_WIDTHS.from && point.width <= BAR_WIDTHS.to)
);

/**
 * A store view as far as its theme goes: the code of the family its theme belongs to, or null for none, and the
 * widths the theme gives the family's breakpoints. Without any, the breakpoints have the family's widths.
 */
export interface ThemedStore {
    readonly id: number;
    readonly family: string | null;
    readonly breakpoints?: readonly Breakpoint[];
}

/** The family a store view's theme belongs to, with the widths of that theme; nothing for a theme of none. */
export function familyOfStore(
    families: readonly ThemeFamily[],
    store: ThemedStore | undefined
): ThemeFamily | undefined {
    const family = families.find((one) => one.code === store?.family);
    const breakpoints = store?.breakpoints ?? [];

    return family === undefined || breakpoints.length === 0 ? family : { ...family, breakpoints };
}

/**
 * The families the Design of a menu is drawn for, in the order the shop registers them: those of the store views the
 * menu is placed in; while it is placed in none, those of every store view it may serve; and every family when no
 * such store view has a theme of one, so there is always a family to choose where the bar starts for. A family has
 * the widths of the theme of the first of those store views.
 */
export function familiesInUse(
    families: readonly ThemeFamily[],
    stores: readonly ThemedStore[],
    placed: readonly number[]
): readonly ThemeFamily[] {
    const of = (chosen: readonly ThemedStore[]): readonly ThemeFamily[] =>
        families.flatMap((family) => familyOfStore(families, chosen.find((store) => store.family === family.code)) ?? []);
    const inPlace = of(stores.filter((store) => placed.includes(store.id)));
    if (inPlace.length > 0) {
        return inPlace;
    }
    const served = of(stores);

    return served.length > 0 ? served : families;
}
