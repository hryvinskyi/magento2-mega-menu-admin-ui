/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sentences of the Menus page, chosen from the phrases the server sent for the codes its document gives: what is
 * live of a menu, what comes next for it, what a store view shows in its place, what its checks found, where it is
 * placed, its bar, its line of facts, and a switch coming up. Each code has its own sentence in an exhaustive map, so a
 * code the page does not word is a type error, not a blank. Names are joined the admin's locale's way; the parts of one
 * line are set apart by a middle dot, and whole sentences follow each other.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import {
    themesOf,
    type ChecksFound,
    type LiveCode,
    type LiveFact,
    type MenuRow,
    type NextCode,
    type NextFact,
    type NoteCode,
    type PlaceCode,
    type ServedStore,
    type StoreNote,
    type SwitchCode,
    type Upcoming,
} from '../domain/model.ts';

const LIVE: { readonly [C in LiveCode]: (fact: LiveFact, words: Translator) => string } = {
    never: (_fact, words) => words.t('menus.line.never'),
    since: (fact, words) => words.t('menus.line.since', fact.date),
    regular: (fact, words) => words.t('menus.line.regular', fact.date),
    campaign: (fact, words) => words.t('menus.line.campaign', fact.name, fact.date),
};

const NEXT: { readonly [C in NextCode]: (fact: NextFact, stores: readonly ServedStore[], words: Translator) => string } = {
    takesOver: (fact, _stores, words) => words.t('menus.line.takesOver', fact.name, fact.day, fact.time),
    ends: (fact, _stores, words) => words.t('menus.line.ends', fact.name, fact.day, fact.time),
    resumes: (fact, _stores, words) => words.t('menus.line.resumes', fact.name, fact.day, fact.time),
    regular: (fact, _stores, words) => words.t('menus.line.back', fact.day, fact.time),
    version: (fact, _stores, words) => words.t('menus.line.version', fact.day, fact.time),
    base: (fact, _stores, words) => words.t('menus.line.base', fact.name, fact.day, fact.time),
    first: (fact, _stores, words) => words.t('menus.line.first', fact.day, fact.time),
    nothing: (_fact, _stores, words) => words.t('menus.line.nothing'),
    willTakeOver: (_fact, stores, words) => words.t('menus.line.willTakeOver', words.list(stores.map((store) => store.name))),
    notPlacedYet: (_fact, _stores, words) => words.t('menus.line.notPlacedYet'),
    notPlaced: (_fact, _stores, words) => words.t('menus.line.notPlaced'),
};

const NOTES: { readonly [C in NoteCode]: (note: StoreNote, words: Translator) => string } = {
    published: (note, words) => words.t('menus.note.published', note.date),
    campaign: (note, words) => words.t('menus.note.campaign', note.name, note.date),
    shown: (note, words) => words.tn('menus.note.shown', note.stores.length, words.list(note.stores), note.name),
    theme: (note, words) => words.tn('menus.note.theme', note.stores.length, words.list(note.stores)),
    off: (note, words) => words.t('menus.note.off', words.list(note.stores)),
    closed: (note, words) => words.tn('menus.note.closed', note.stores.length, words.list(note.stores)),
    nowhere: (_note, words) => words.t('menus.note.nowhere'),
    waitingCampaign: (note, words) => words.t('menus.note.waitingCampaign', note.name, note.date),
    waitingRegular: (note, words) => words.t('menus.note.waitingRegular', note.date),
};

/** An entry under a campaign of the same menu names neither again: the entry above does. */
const UPCOMING: { readonly [C in SwitchCode]: (entry: Upcoming, words: Translator) => string } = {
    takesOver: (entry, words) => (entry.follows
        ? words.t('menus.upcoming.takesOver.follows', entry.name, entry.time)
        : words.t('menus.upcoming.takesOver', entry.name, entry.menu.name, entry.time)),
    ends: (entry, words) => words.t('menus.upcoming.ends', entry.name, entry.menu.name, entry.time),
    resumes: (entry, words) => words.t('menus.upcoming.resumes', entry.name, entry.menu.name, entry.time),
    regular: (entry, words) => (entry.follows
        ? words.t('menus.upcoming.back.follows', entry.time)
        : words.t('menus.upcoming.back', entry.menu.name, entry.time)),
    version: (entry, words) => words.t('menus.upcoming.version', entry.menu.name, entry.time),
    base: (entry, words) => words.t('menus.upcoming.base', entry.name, entry.menu.name, entry.time),
    first: (entry, words) => words.t('menus.upcoming.first', entry.menu.name, entry.time),
};

const PLACE: { readonly [C in PlaceCode]: string } = {
    header: 'menus.row.header',
    manual: 'menus.row.manual',
};

/** Parts of one line, set apart by a middle dot. */
const joinParts = (parts: readonly string[]): string => parts.filter((part) => part !== '').join(' · ');

/** What is live of a menu. */
export const liveLine = (fact: LiveFact, words: Translator): string => LIVE[fact.code](fact, words);

/** What comes next for a menu that serves these store views. */
export const nextLine = (fact: NextFact, stores: readonly ServedStore[], words: Translator): string =>
    NEXT[fact.code](fact, stores, words);

/** What store views show in place of a published menu. */
export const noteLine = (note: StoreNote, words: Translator): string => NOTES[note.code](note, words);

/** What the checks of a draft found: links that fail, when that is all; things to look at otherwise. */
export const checksLine = (found: ChecksFound, words: Translator): string =>
    words.tn(found.links === found.count ? 'menus.row.links' : 'menus.row.checks', found.count);

/** A switch coming up, as the side column says it beside its day. */
export const upcomingLine = (entry: Upcoming, words: Translator): string => UPCOMING[entry.code](entry, words);

/** The theme of a store view, or of several joined, as a row and the side column name it. */
export const themeLine = (themes: readonly string[], words: Translator): string =>
    themes.length === 0 ? '' : words.t('menus.row.theme', words.list(themes));

/** Where a menu is placed, the store views it serves, and their themes, each once. */
export function whereLine(row: MenuRow, words: Translator): string {
    const stores = row.place.stores;
    return joinParts([
        words.t(PLACE[row.place.code]),
        stores.length === 0 ? words.t('menus.row.noStoreView') : words.list(stores.map((store) => store.name)),
        themeLine(themesOf(stores), words),
    ]);
}

/** The bar as visitors read it: its titles in their order, or that it is empty, or that it could not be read. */
export function barLine(row: Pick<MenuRow, 'bar'>, words: Translator): string {
    if (row.bar === null) {
        return words.t('menus.row.unreadBar');
    }
    return row.bar.length === 0 ? words.t('menus.row.emptyBar') : joinParts(row.bar.map((entry) => entry.title));
}

/**
 * The lines under the bar: what is live, what comes next, and who changed the menu last and when, after a line of what
 * its store views show in its place, if any does. A published menu nobody is shown says all of it in sentences.
 */
export function factLines(row: MenuRow, words: Translator): readonly string[] {
    const { live, next, changed } = row.line;
    const notes = row.notes.map((note) => noteLine(note, words));
    if (live === null || next === null) {
        return [[...notes, words.t('menus.note.changed', changed.on, changed.by)].join(' ')];
    }
    const facts = joinParts([
        liveLine(live, words),
        nextLine(next, row.place.stores, words),
        words.t('menus.line.changed', changed.on, changed.by),
    ]);
    return notes.length === 0 ? [facts] : [notes.join(' '), facts];
}
