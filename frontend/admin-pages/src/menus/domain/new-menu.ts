/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The "New menu" form: what a person fills in (a name, where the menu goes, the store views whose header it is for,
 * what it starts from, and which menu a copy copies), what the form finds wrong before anything is sent, what each
 * store view says about its header, and what is sent.
 *
 * The form mirrors only what gives an early hint — a name that is missing or whose identifier a menu has, no store
 * view for a header menu. The server checks everything again and its answer decides. Faults and notes are codes with
 * their values; the page words them.
 */
import { identifierOf } from './menu-code.ts';
import type { MenuRow, MenusData, PlaceCode, StoreHeader } from './model.ts';

/** The seed that starts a menu as a copy of another one, which the form then asks for. */
export const COPY_SEED = 'copy';

export interface NewMenuForm {
    /** As typed. */
    readonly name: string;
    readonly place: PlaceCode;
    /** The ids of the store views ticked. */
    readonly stores: readonly number[];
    /** The code of the seed it starts from. */
    readonly seed: string;
    /** The id of the menu a copy copies; null when there is none to copy. */
    readonly copyOf: number | null;
}

interface NameFaults {
    nameMissing: Record<never, never>;
    nameTooLong: Record<never, never>;
    identifierTaken: { readonly identifier: string };
}

export type NameFaultCode = keyof NameFaults;

/** What is wrong with the name: it is missing, too long, or gives an identifier a menu has. */
export type NameFault<K extends NameFaultCode = NameFaultCode> = { [P in K]: { readonly code: P } & NameFaults[P] }[K];

/** What is wrong with the store views. */
export type StoresFault = { readonly code: 'noStoreView' };

export interface NewMenuFaults {
    readonly name: NameFault | null;
    readonly stores: StoresFault | null;
}

export const NO_FAULTS: NewMenuFaults = Object.freeze({ name: null, stores: null });

export const hasFault = (faults: NewMenuFaults): boolean => faults.name !== null || faults.stores !== null;

interface StoreNotes {
    /** The store view itself is disabled. */
    closed: Record<never, never>;
    /** The store view is disabled, and the menu its header is given to now loses it. */
    closedReassign: { readonly menu: string };
    disabled: Record<never, never>;
    reassign: { readonly menu: string };
    takesPlace: { readonly menu: string };
    shows: { readonly menu: string };
    own: Record<never, never>;
    theme: { readonly theme: string };
    none: Record<never, never>;
}

export type StoreNoteCode = keyof StoreNotes;

/**
 * What a store view says about its header beside its box: for a header menu, that this one takes the place of the
 * menu its header shows (ticked) or which menu that is (not ticked), or that it shows the theme's own; for a menu put
 * by hand, its theme, or nothing for a theme of no known family.
 */
export type StoreNote<K extends StoreNoteCode = StoreNoteCode> = { [P in K]: { readonly code: P } & StoreNotes[P] }[K];

/** What the server is asked to create. */
export interface NewMenuRequest {
    readonly name: string;
    readonly place: PlaceCode;
    readonly stores: readonly number[];
    readonly seed: string;
    readonly copyOf: number | null;
}

/** The seed offered first: the one recommended, else the first listed; none when nothing is listed. */
function firstSeed(data: MenusData): string {
    return (data.seeds.find((seed) => seed.recommended) ?? data.seeds[0])?.code ?? '';
}

/** The menus a copy can start from: the live ones first, each group in the order of the list. */
export const menusToCopy = (menus: readonly MenuRow[]): readonly MenuRow[] => [
    ...menus.filter((menu) => menu.status === 'live'),
    ...menus.filter((menu) => menu.status !== 'live'),
];

/**
 * The form as it opens: the given name, in the header of no store view yet, from the seed recommended, and — should
 * a copy be chosen — copying the first menu there is to copy.
 */
export function startNewMenu(data: MenusData, name: string): NewMenuForm {
    return { name, place: 'header', stores: [], seed: firstSeed(data), copyOf: menusToCopy(data.menus)[0]?.id ?? null };
}

function nameFault(name: string, menus: readonly MenuRow[]): NameFault | null {
    if (name.trim() === '') {
        return { code: 'nameMissing' };
    }
    const identifier = identifierOf(name);
    return menus.some((menu) => menu.code === identifier) ? { code: 'identifierTaken', identifier } : null;
}

/** What the form finds wrong, among the menus the page shows. */
export function checkNewMenu(form: NewMenuForm, menus: readonly MenuRow[]): NewMenuFaults {
    return {
        name: nameFault(form.name, menus),
        stores: form.place === 'header' && form.stores.length === 0 ? { code: 'noStoreView' } : null,
    };
}

/** For a header menu, what the store view's header shows and what this menu would do to it. */
function headerNote(header: StoreHeader, form: NewMenuForm): StoreNote {
    if (!header.active) {
        return header.menu !== null && form.stores.includes(header.id)
            ? { code: 'closedReassign', menu: header.menu.name }
            : { code: 'closed' };
    }
    if (!header.enabled) {
        return header.menu !== null && form.stores.includes(header.id)
            ? { code: 'reassign', menu: header.menu.name }
            : { code: 'disabled' };
    }
    if (header.menu === null) {
        return { code: 'own' };
    }
    return form.stores.includes(header.id)
        ? { code: 'takesPlace', menu: header.menu.name }
        : { code: 'shows', menu: header.menu.name };
}

/** What each place makes a store view say: its header for a header menu, its theme for a menu put by hand. */
const NOTES: { readonly [P in PlaceCode]: (header: StoreHeader, form: NewMenuForm) => StoreNote } = {
    header: headerNote,
    manual: (header) => (header.theme === null ? { code: 'none' } : { code: 'theme', theme: header.theme }),
};

export const storeNote = (header: StoreHeader, form: NewMenuForm): StoreNote => NOTES[form.place](header, form);

/** What is sent: the menu to copy only with the seed that copies. */
export const newMenuRequest = (form: NewMenuForm): NewMenuRequest => ({
    name: form.name,
    place: form.place,
    stores: form.stores,
    seed: form.seed,
    copyOf: form.seed === COPY_SEED ? form.copyOf : null,
});
