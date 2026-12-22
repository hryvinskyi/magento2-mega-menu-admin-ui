/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Importing a file of menus, as a person goes through it: no file yet; a file chosen and being read; what the server
 * read in it, or why it is no file to import; the import on its way; done, or failed with the file and the choices
 * kept to run it again.
 *
 * - A file larger than the limit the page was given is refused before it is read, so nothing is sent.
 * - Each link the file has to a thing this shop does not have starts with the way the server suggests, until the
 *   person picks another; a link with no address to keep can only be left out. Every such link is sent with its choice.
 * - Choosing another file starts again, except while the import is on its way.
 *
 * Every event has its own handler in an exhaustive map, and a moment an event does not belong to stays as it is. The
 * server decides what a file holds and what an import does; the moments and the person's decisions are all this
 * holds. Which sentence a moment calls for is a code with its values; the page words it.
 */

/** What the server read of one menu of a file. */
export interface ImportedMenu {
    readonly name: string;
    /** The identifier the file gives the menu. */
    readonly code: string;
    /** The names of its versions: the regular menu's, then each campaign's. */
    readonly versions: readonly string[];
    /** The campaigns that lose the dates the file gives them: the admin's role may not publish. */
    readonly undated: readonly string[];
    /** How many items its bar has, and how many of them have a submenu. */
    readonly bar: number;
    readonly withSubmenu: number;
    /** How many links it has to a category or a CMS page, and how many of those this shop has. */
    readonly links: number;
    readonly found: number;
}

/**
 * The kind of thing a link names: a category by its URL key path, a CMS page by its identifier, or one of a kind the
 * page has no words of its own for.
 */
export type LinkKind = 'cat' | 'cms' | 'other';

/** What becomes of a link this shop does not have: left out, or kept as the address it offers. */
export type LinkChoice = 'leaveOut' | 'keepAddress';
export const LINK_CHOICES: readonly LinkChoice[] = Object.freeze(['leaveOut', 'keepAddress']);

/** An item of the bar that holds a link and arrives without it. */
export interface LinkHolder {
    readonly title: string;
    /** The keys of the links that take the item away with them when they are left out. */
    readonly links: readonly string[];
}

/** A link of the file to a thing this shop does not have; one entry for every place it is linked from. */
export interface MissingLink {
    /** What the choice for it is sent under. */
    readonly key: string;
    readonly kind: LinkKind;
    /** How the file names the thing. */
    readonly label: string;
    /** Where it is linked from: the titles that lead to each place, written by the server. */
    readonly usedIn: readonly string[];
    /** The address it is kept as; empty when it cannot be kept. */
    readonly address: string;
    /** The way the server would let it go. */
    readonly suggested: LinkChoice;
    /** Whether a submenu, or a block that cannot work without it, goes with it when it is left out. */
    readonly submenu: boolean;
    readonly block: boolean;
    readonly holders: readonly LinkHolder[];
}

/**
 * What the server read in a file: its menus in the file's order, the links this shop does not have, and where and when
 * the file was exported — the shop's host and the day, worded by the server; empty when the file does not say.
 */
export interface ImportPreview {
    readonly menus: readonly ImportedMenu[];
    readonly missing: readonly MissingLink[];
    readonly shop: string;
    readonly exported: string;
}

/** What the person decided, by the link's key; a link not named goes the way the server suggests. */
export type Choices = Readonly<Record<string, LinkChoice>>;

/** The file chosen, as the browser describes it: its name and its size in bytes. */
export interface FileFacts {
    readonly name: string;
    readonly size: number;
}

interface Refusals {
    /** Larger than the limit the page was given, in bytes: refused before it was read. */
    tooLarge: { readonly limit: number };
    /** Not a menu export: the member the file starts with, empty when it is not a JSON object. */
    notExport: { readonly firstMember: string };
    /** A menu export with a fault: what is wrong, in the server's words, and the place in the file. */
    invalid: { readonly reason: string; readonly path: string };
}

export type ImportRefusalCode = keyof Refusals;

/** Why a file is not one to import. */
export type ImportRefusal<K extends ImportRefusalCode = ImportRefusalCode> =
    { [P in K]: { readonly code: P } & Refusals[P] }[K];

interface Steps {
    empty: Record<never, never>;
    reading: { readonly file: FileFacts };
    previewed: { readonly file: FileFacts; readonly preview: ImportPreview; readonly choices: Choices };
    refused: { readonly file: FileFacts; readonly refusal: ImportRefusal };
    importing: { readonly file: FileFacts; readonly preview: ImportPreview; readonly choices: Choices };
    /** The last request failed: the file stays, with what the server read of it when it got that far. */
    failed: { readonly file: FileFacts; readonly preview: ImportPreview | null; readonly choices: Choices };
    done: { readonly file: FileFacts };
}

export type ImportStepCode = keyof Steps;

export type ImportState<K extends ImportStepCode = ImportStepCode> = { [P in K]: { readonly step: P } & Steps[P] }[K];

interface ImportEvents {
    chosen: { readonly file: FileFacts; readonly limit: number };
    previewed: { readonly preview: ImportPreview };
    refused: { readonly refusal: ImportRefusal };
    failed: Record<never, never>;
    picked: { readonly key: string; readonly choice: LinkChoice };
    started: Record<never, never>;
    imported: Record<never, never>;
}

export type ImportEventKind = keyof ImportEvents;

export type ImportEvent<K extends ImportEventKind = ImportEventKind> =
    { [P in K]: { readonly type: P } & ImportEvents[P] }[K];

export const NO_FILE: ImportState = Object.freeze({ step: 'empty' });

/** The file with what the server read of it and the choices made, in the moments that have them. */
interface Decided {
    readonly file: FileFacts;
    readonly preview: ImportPreview;
    readonly choices: Choices;
}

function decidedIn(state: ImportState): Decided | null {
    if (state.step === 'previewed' || state.step === 'importing') {
        return state;
    }
    return state.step === 'failed' && state.preview !== null
        ? { file: state.file, preview: state.preview, choices: state.choices }
        : null;
}

/** Whether the import can be run now: the server read the file, and nothing is on its way. */
export const canRun = (state: ImportState): boolean =>
    state.step === 'previewed' || (state.step === 'failed' && state.preview !== null);

/** The ways a link can go: leaving it out always, keeping it as an address when it has one. */
export const offeredChoices = (link: MissingLink): readonly LinkChoice[] =>
    (link.address === '' ? ['leaveOut'] : LINK_CHOICES);

/** What becomes of the link with `key`: the person's choice, else the server's, as far as the link offers it. */
export function choiceOf(state: ImportState, key: string): LinkChoice {
    const decided = decidedIn(state);
    const link = decided?.preview.missing.find((missing) => missing.key === key);
    const choice = decided?.choices[key] ?? link?.suggested;
    return link !== undefined && choice !== undefined && offeredChoices(link).includes(choice) ? choice : 'leaveOut';
}

/** How many of a file's links lead to a thing this shop does not have: one for each place a link stands in. */
export const missingPlaces = (preview: ImportPreview): number =>
    preview.menus.reduce((sum, menu) => sum + menu.links - menu.found, 0);

/** The choice sent for every link the file has to a thing this shop does not have. */
export function sentChoices(state: ImportState): Choices {
    const decided = decidedIn(state);
    return decided === null
        ? {}
        : Object.fromEntries(decided.preview.missing.map((link) => [link.key, choiceOf(state, link.key)]));
}

interface LinkEffects {
    /** `rest`: the items of the bar that arrive without it; `submenu`, `block`: what goes with it. */
    leaveOut: { readonly rest: readonly string[]; readonly submenu: boolean; readonly block: boolean };
    keepAddress: { readonly address: string };
}

export type LinkEffectCode = keyof LinkEffects;

/** What a choice does to a link, said under it. */
export type LinkEffect<K extends LinkEffectCode = LinkEffectCode> = { [P in K]: { readonly code: P } & LinkEffects[P] }[K];

/** The items of the bar that hold the link and arrive without it: none of the links that take them away is left out. */
const restOf = (state: ImportState, link: MissingLink): readonly string[] => [...new Set(link.holders
    .filter((holder) => holder.links.every((key) => choiceOf(state, key) !== 'leaveOut'))
    .map((holder) => holder.title))];

const effects: { readonly [C in LinkChoice]: (state: ImportState, link: MissingLink) => LinkEffect } = {
    leaveOut: (state, link) => ({ code: 'leaveOut', rest: restOf(state, link), submenu: link.submenu, block: link.block }),
    keepAddress: (_state, link) => ({ code: 'keepAddress', address: link.address }),
};

/** What the way a link goes now does. */
export const effectOf = (state: ImportState, link: MissingLink): LinkEffect => effects[choiceOf(state, link.key)](state, link);

/** A size in bytes as the whole kilobytes it starts, never less than one. */
export const kilobytes = (bytes: number): number => Math.max(1, Math.ceil(bytes / 1024));

interface FileLines {
    none: Record<never, never>;
    reading: Record<never, never>;
    size: { readonly kilobytes: number };
    exported: { readonly kilobytes: number; readonly day: string; readonly shop: string };
}

export type FileLineCode = keyof FileLines;

/** Whether the file could not be read, so there is nothing to import from it. */
export const isUnread = (state: ImportState): boolean => state.step === 'failed' && state.preview === null;

/**
 * What the line under the file's name says: nothing before a file is chosen; that it is being read; its size; or its
 * size with where and when it was exported, once the server read both in it.
 */
export type FileLine<K extends FileLineCode = FileLineCode> = { [P in K]: { readonly code: P } & FileLines[P] }[K];

export function fileLine(state: ImportState): FileLine {
    if (state.step === 'empty') {
        return { code: 'none' };
    }
    if (state.step === 'reading') {
        return { code: 'reading' };
    }
    const size = kilobytes(state.file.size);
    const preview = decidedIn(state)?.preview;
    return preview === undefined || preview.shop === '' || preview.exported === ''
        ? { code: 'size', kilobytes: size }
        : { code: 'exported', kilobytes: size, day: preview.exported, shop: preview.shop };
}

const handlers: { readonly [K in ImportEventKind]: (state: ImportState, event: ImportEvent<K>) => ImportState } = {
    chosen: (state, event) => {
        if (state.step === 'importing') {
            return state;
        }
        return event.file.size > event.limit
            ? { step: 'refused', file: event.file, refusal: { code: 'tooLarge', limit: event.limit } }
            : { step: 'reading', file: event.file };
    },
    previewed: (state, event) =>
        (state.step === 'reading' ? { step: 'previewed', file: state.file, preview: event.preview, choices: {} } : state),
    refused: (state, event) => (state.step === 'reading' ? { step: 'refused', file: state.file, refusal: event.refusal } : state),
    failed: (state) => {
        if (state.step === 'reading') {
            return { step: 'failed', file: state.file, preview: null, choices: {} };
        }
        return state.step === 'importing'
            ? { step: 'failed', file: state.file, preview: state.preview, choices: state.choices }
            : state;
    },
    picked: (state, event) => {
        if (state.step !== 'previewed' && state.step !== 'failed') {
            return state;
        }
        const link = state.preview?.missing.find((missing) => missing.key === event.key);
        if (link === undefined || !offeredChoices(link).includes(event.choice)) {
            return state;
        }
        return { ...state, choices: { ...state.choices, [event.key]: event.choice } };
    },
    started: (state) => {
        const decided = decidedIn(state);
        return decided === null || !canRun(state)
            ? state
            : { step: 'importing', file: decided.file, preview: decided.preview, choices: decided.choices };
    },
    imported: (state) => (state.step === 'importing' ? { step: 'done', file: state.file } : state),
};

/** The moment after `event`. */
export function stepImport<K extends ImportEventKind>(state: ImportState, event: ImportEvent<K>): ImportState {
    return handlers[event.type](state, event);
}
