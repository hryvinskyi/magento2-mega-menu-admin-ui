/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page as the server's document gives it: the menus by name, each store view's header, the switches coming
 * up, what a new menu can start from, and what this admin may do. Every fact is the server's: names, dates and times
 * arrive written for the admin, and a moment comes as a code with its values, which the page words. The page shows
 * them and works nothing out.
 */

/** Where a menu is placed: in the header in place of the theme's own menu, or wherever a widget or layout puts it. */
export type PlaceCode = 'header' | 'manual';
export const PLACE_CODES: readonly PlaceCode[] = Object.freeze(['header', 'manual']);

/** What is live of a menu: nothing yet, its regular version since a day, or a campaign since a day. */
export type LiveCode = 'never' | 'since' | 'campaign';
export const LIVE_CODES: readonly LiveCode[] = Object.freeze(['never', 'since', 'campaign']);

/** A moment at which what is live of a menu changes: a campaign takes over, a version hands back, a version takes over. */
export type SwitchCode = 'takesOver' | 'ends' | 'version';
export const SWITCH_CODES: readonly SwitchCode[] = Object.freeze(['takesOver', 'ends', 'version']);

/**
 * What comes next for a menu: one of the switches; or, with no switch, that nothing is scheduled (a live menu), that
 * publishing will take over the header of its store views, that it is not placed yet, or that it serves no store view.
 */
export type NextCode = SwitchCode | 'nothing' | 'willTakeOver' | 'notPlacedYet' | 'notPlaced';
export const NEXT_CODES: readonly NextCode[] = Object.freeze([
    ...SWITCH_CODES,
    'nothing',
    'willTakeOver',
    'notPlacedYet',
    'notPlaced',
]);

/** A store view a menu serves, with the label of its theme family; null when its theme belongs to no known family. */
export interface ServedStore {
    readonly id: number;
    readonly name: string;
    readonly theme: string | null;
}

/** A title of the bar as visitors read it. */
export interface BarEntry {
    readonly title: string;
}

export interface LiveFact {
    readonly code: LiveCode;
    /** The campaign's name; empty for the other codes. */
    readonly name: string;
    /** Since when; empty for a menu never published. */
    readonly date: string;
}

/** What comes next. A member its sentence does not use is empty, or null for the number. */
export interface NextFact {
    readonly code: NextCode;
    readonly name: string;
    readonly number: number | null;
    readonly day: string;
    readonly time: string;
}

export interface MenuRow {
    readonly id: number;
    readonly name: string;
    /** The identifier a widget or layout refers to. */
    readonly code: string;
    /** Whether a regular version is in effect. */
    readonly live: boolean;
    /** How many changes the draft holds that are not published. */
    readonly changes: number;
    readonly place: { readonly code: PlaceCode; readonly stores: readonly ServedStore[] };
    readonly bar: readonly BarEntry[];
    readonly line: {
        readonly live: LiveFact;
        readonly next: NextFact;
        readonly changed: { readonly on: string; readonly by: string };
    };
    /** What this admin may do with the menu. */
    readonly may: { readonly rename: boolean; readonly duplicate: boolean; readonly delete: boolean };
}

/** A menu named by its id and name. */
export interface MenuName {
    readonly id: number;
    readonly name: string;
}

/** A store view and the menu its header shows; null for the theme's own. */
export interface StoreHeader {
    readonly id: number;
    readonly name: string;
    readonly theme: string | null;
    readonly menu: MenuName | null;
}

/** A switch coming up, with the menu it changes. */
export interface Upcoming {
    readonly menu: MenuName;
    readonly code: SwitchCode;
    readonly name: string;
    readonly number: number | null;
    readonly day: string;
    readonly time: string;
}

/** What a new menu can start from; the first is the one recommended. */
export interface Seed {
    readonly code: string;
    readonly label: string;
    readonly recommended: boolean;
}

export interface MenusData {
    /** By name. */
    readonly menus: readonly MenuRow[];
    /** Every store view, in the shop's order. */
    readonly headers: readonly StoreHeader[];
    /** Soonest first. */
    readonly upcoming: readonly Upcoming[];
    readonly seeds: readonly Seed[];
    readonly may: { readonly change: boolean };
    /** The editor's address; null while there is none to open. */
    readonly editor: string | null;
    /** The largest file an import reads, in bytes. */
    readonly importLimit: number;
}

/** How many menus there are, and how many of them are live. */
export interface MenuCounts {
    readonly all: number;
    readonly live: number;
}

export const countsOf = (menus: readonly MenuRow[]): MenuCounts =>
    ({ all: menus.length, live: menus.filter((menu) => menu.live).length });

/** The theme labels of the store views a menu serves, each once, in the order first met; none for unknown ones. */
export function themesOf(stores: readonly ServedStore[]): readonly string[] {
    const themes = stores.map((store) => store.theme).filter((theme): theme is string => theme !== null);
    return [...new Set(themes)];
}
