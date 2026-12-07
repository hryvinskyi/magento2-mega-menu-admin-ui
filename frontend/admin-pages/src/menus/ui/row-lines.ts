/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sentences of the Menus page, chosen from the phrases the server sent for the codes its document gives: what is
 * live of a menu, what comes next for it, where it is placed, its bar, its line of facts, and a switch coming up. Each code
 * has its own sentence in an exhaustive map, so a code the page does not word is a type error, not a blank. Names
 * are joined the admin's locale's way; the parts of one line are set apart by a middle dot, as the design draws them.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import {
    themesOf,
    type LiveCode,
    type LiveFact,
    type MenuRow,
    type NextCode,
    type NextFact,
    type PlaceCode,
    type ServedStore,
    type SwitchCode,
    type Upcoming,
} from '../domain/model.ts';

const LIVE: { readonly [C in LiveCode]: (fact: LiveFact, words: Translator) => string } = {
    never: (_fact, words) => words.t('menus.line.never'),
    since: (fact, words) => words.t('menus.line.since', fact.date),
    campaign: (fact, words) => words.t('menus.line.campaign', fact.name, fact.date),
};

const NEXT: { readonly [C in NextCode]: (fact: NextFact, stores: readonly ServedStore[], words: Translator) => string } = {
    takesOver: (fact, _stores, words) => words.t('menus.line.takesOver', fact.name, fact.day, fact.time),
    ends: (fact, _stores, words) => words.t('menus.line.ends', fact.name, fact.day, fact.time),
    version: (fact, _stores, words) => words.t('menus.line.version', fact.number ?? '', fact.day, fact.time),
    nothing: (_fact, _stores, words) => words.t('menus.line.nothing'),
    willTakeOver: (_fact, stores, words) => words.t('menus.line.willTakeOver', words.list(stores.map((store) => store.name))),
    notPlacedYet: (_fact, _stores, words) => words.t('menus.line.notPlacedYet'),
    notPlaced: (_fact, _stores, words) => words.t('menus.line.notPlaced'),
};

const UPCOMING: { readonly [C in SwitchCode]: (entry: Upcoming, words: Translator) => string } = {
    takesOver: (entry, words) => words.t('menus.upcoming.takesOver', entry.name, entry.menu.name, entry.time),
    ends: (entry, words) => words.t('menus.upcoming.ends', entry.name, entry.menu.name, entry.time),
    version: (entry, words) => words.t('menus.upcoming.version', entry.number ?? '', entry.menu.name, entry.time),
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

/** The bar as visitors read it: its titles in their order, or that it is empty. */
export const barLine = (row: MenuRow, words: Translator): string =>
    (row.bar.length === 0 ? words.t('menus.row.emptyBar') : joinParts(row.bar.map((entry) => entry.title)));

/** What is live, what comes next, and who changed the menu last and when. */
export const metaLine = (row: MenuRow, words: Translator): string => joinParts([
    liveLine(row.line.live, words),
    nextLine(row.line.next, row.place.stores, words),
    words.t('menus.line.changed', row.line.changed.on, row.line.changed.by),
]);
