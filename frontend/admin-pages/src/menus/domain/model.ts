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

/**
 * Where a menu stands: never published; never published, with a first publication still to come; published and shown
 * in a store view at least; published and shown in none.
 */
export type MenuStatus = 'draft' | 'scheduled' | 'live' | 'notShown';
export const MENU_STATUSES: readonly MenuStatus[] = Object.freeze(['draft', 'scheduled', 'live', 'notShown']);

/**
 * What is live of a menu: nothing yet, its regular menu since a day, its regular menu beside campaigns, published on a
 * day, or a campaign since a day.
 */
export type LiveCode = 'never' | 'since' | 'regular' | 'campaign';
export const LIVE_CODES: readonly LiveCode[] = Object.freeze(['never', 'since', 'regular', 'campaign']);

/**
 * A moment at which what is live of a menu changes: a campaign takes over, ends or resumes; the regular menu is back
 * after one, changes, or changes under a campaign that goes on (`base`); the menu is published for the first time.
 */
export type SwitchCode = 'takesOver' | 'ends' | 'version' | 'base' | 'resumes' | 'regular' | 'first';
export const SWITCH_CODES: readonly SwitchCode[] =
    Object.freeze(['takesOver', 'ends', 'version', 'base', 'resumes', 'regular', 'first']);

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

/**
 * What a store view shows in place of a published menu, or why it is not on the page: the regular menu's or the
 * campaign's day; another menu, the theme's own, or nothing of this module where it is switched off; nothing at all
 * where the store view is disabled; no store view at all; a version that is in effect and has not reached the page yet.
 */
export type NoteCode =
    | 'published'
    | 'campaign'
    | 'shown'
    | 'theme'
    | 'off'
    | 'closed'
    | 'nowhere'
    | 'waitingCampaign'
    | 'waitingRegular';
export const NOTE_CODES: readonly NoteCode[] =
    Object.freeze(['published', 'campaign', 'shown', 'theme', 'off', 'closed', 'nowhere', 'waitingCampaign', 'waitingRegular']);

/** The first draft AI Models was asked for: none asked, on its way, waiting to be looked at, or failed. */
export type ProposalState = 'none' | 'asked' | 'ready' | 'failed';
export const PROPOSAL_STATES: readonly ProposalState[] = Object.freeze(['none', 'asked', 'ready', 'failed']);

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

/** What comes next. A member its sentence does not use is empty. */
export interface NextFact {
    readonly code: NextCode;
    readonly name: string;
    readonly day: string;
    readonly time: string;
}

/** What a store view shows in place of a published menu. A member its sentence does not use is empty. */
export interface StoreNote {
    readonly code: NoteCode;
    readonly name: string;
    readonly date: string;
    /** The names of the store views it is said of. */
    readonly stores: readonly string[];
}

/** What the checks of a draft found: how many things to look at, and how many of them are links that fail. */
export interface ChecksFound {
    readonly count: number;
    readonly links: number;
}

export interface MenuRow {
    readonly id: number;
    readonly name: string;
    /** The identifier a widget or layout refers to. */
    readonly code: string;
    readonly status: MenuStatus;
    /** How many changes the draft holds that are not published. */
    readonly changes: number;
    /** Null when the draft could not be checked. */
    readonly checks: ChecksFound | null;
    readonly proposal: ProposalState;
    readonly place: { readonly code: PlaceCode; readonly stores: readonly ServedStore[] };
    /** The bar visitors read, or the draft's for a menu they are not shown; null when it could not be read. */
    readonly bar: readonly BarEntry[] | null;
    /** What is live and what comes next are null for a published menu nobody is shown: the notes say the rest. */
    readonly line: {
        readonly live: LiveFact | null;
        readonly next: NextFact | null;
        readonly changed: { readonly on: string; readonly by: string };
    };
    readonly notes: readonly StoreNote[];
    /** What this admin may do with the menu. */
    readonly may: { readonly rename: boolean; readonly duplicate: boolean; readonly delete: boolean };
}

/** A menu with more things to look at in its draft than it was read with, unless the draft could not be checked. */
export const withMoreFound = (row: MenuRow, more: number): MenuRow =>
    (row.checks === null || more === 0 ? row : { ...row, checks: { ...row.checks, count: row.checks.count + more } });

/** A menu named by its id and name. */
export interface MenuName {
    readonly id: number;
    readonly name: string;
}

/** The assignment survives disabling the header in a store view. */
export interface StoreHeader {
    readonly id: number;
    readonly name: string;
    readonly theme: string | null;
    /** Whether the shop shows the store view to visitors. */
    readonly active: boolean;
    readonly enabled: boolean;
    readonly menu: MenuName | null;
}

/** A switch coming up, with the menu it changes. */
export interface Upcoming {
    readonly menu: MenuName;
    readonly code: SwitchCode;
    readonly name: string;
    readonly day: string;
    readonly time: string;
    /** The entry before is a campaign of the same menu, which this one ends. */
    readonly follows: boolean;
}

/** What a new menu can start from; the first is the one recommended. */
export interface Seed {
    readonly code: string;
    readonly label: string;
    readonly recommended: boolean;
}

/** How many top-level categories a menu that follows the catalogue starts with; nulls when the catalogue cannot say. */
export interface StartingCategories {
    readonly id: number;
    readonly count: number | null;
    /** Those in the theme's own menu that have nothing in stock, which such a menu does not show. */
    readonly leftOut: number | null;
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
    readonly versions: string | null;
    readonly suggestions: string | null;
    readonly create: boolean;
    readonly ai: boolean;
    readonly defaultStoreId: number;
    readonly catalogue: readonly StartingCategories[];
    /** The largest file an import reads, in bytes. */
    readonly importLimit: number;
}

/** How many menus there are, and how many of them are live. */
export interface MenuCounts {
    readonly all: number;
    readonly live: number;
}

/** Whether a version of the menu is in effect, shown or not: what a copy takes and what a delete warns about follow it. */
export const isPublished = (row: MenuRow): boolean => row.status === 'live' || row.status === 'notShown';

export const countsOf = (menus: readonly MenuRow[]): MenuCounts =>
    ({ all: menus.length, live: menus.filter((menu) => menu.status === 'live').length });

/** The theme labels of the store views a menu serves, each once, in the order first met; none for unknown ones. */
export function themesOf(stores: readonly ServedStore[]): readonly string[] {
    const themes = stores.map((store) => store.theme).filter((theme): theme is string => theme !== null);
    return [...new Set(themes)];
}
