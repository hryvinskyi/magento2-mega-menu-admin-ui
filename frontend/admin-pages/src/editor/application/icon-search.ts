/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where the drawer of icons stands: the set and the words looked for, what has been found of them so far, and the
 * icon the part has now.
 *
 * Three rules hold over the searching, and all are here rather than in the screen:
 *
 * - **the icon chosen now leads its set.** While no words are typed it stands before the others, whatever page of the
 *   set it is on, and is not shown twice when that page comes;
 * - **a further page is added to what is shown**, and stays there when the page after it cannot be read;
 * - **another set starts again.** Its icons are drawn another way, so none of the set before it stays; other words in
 *   the same set keep what is shown until their answer comes.
 *
 * Nothing here reaches the server: the drawer's hook asks the search and tells this what came back.
 */
import type { RequestFailure } from '@hryvinskyi/admin-ui';
import type { DrawnIcon, IconLook } from '../domain/icons.ts';
import type { FoundIcons, IconSetFound } from './ports.ts';

/** What has been found for one search, page after page. */
interface Found {
    /** The words that were looked for. */
    readonly words: string;
    readonly look: IconLook;
    readonly icons: readonly DrawnIcon[];
}

/** The icon the part has now, drawn. */
export interface ChosenIcon {
    readonly set: string;
    readonly icon: DrawnIcon;
}

export interface IconSearchState {
    readonly set: string;
    /** What is typed in the search, as it was typed. */
    readonly words: string;
    readonly chosen: ChosenIcon | null;
    /** How many icons each set has for the words answered last; empty before the first answer. */
    readonly sets: readonly IconSetFound[];
    readonly found: Found | null;
    /** Whether an answer is still to come for what is looked for. */
    readonly asking: boolean;
    readonly failure: RequestFailure | null;
}

interface Events {
    typed: { readonly words: string };
    choseSet: { readonly set: string };
    /** A page is on its way. */
    asking: Record<never, never>;
    found: {
        /** How many icons of the search came before this page. */
        readonly from: number;
        readonly words: string;
        readonly answer: FoundIcons;
        /** The icon the part has now, when it was asked for with this page and its set has it. */
        readonly chosen: ChosenIcon | null;
    };
    failed: { readonly from: number; readonly failure: RequestFailure };
}

export type IconSearchEventType = keyof Events;

export type IconSearchEvent<K extends IconSearchEventType = IconSearchEventType> =
    { [P in K]: { readonly type: P } & Events[P] }[K];

/** The drawer as it opens on a set: its first icons are on their way. */
export const openIconSearch = (set: string): IconSearchState =>
    ({ set, words: '', chosen: null, sets: [], found: null, asking: true, failure: null });

/** The icons on the screen, in their order. */
export function visibleIcons({ set, found, chosen }: IconSearchState): readonly DrawnIcon[] {
    if (found === null || chosen === null || chosen.set !== set || found.words !== '') {
        return found?.icons ?? [];
    }

    return [chosen.icon, ...found.icons.filter((icon) => icon.name !== chosen.icon.name)];
}

/** How many icons a set has for the words answered last; null before the first answer. */
export const foundIn = (state: IconSearchState, set: string): number | null =>
    state.sets.find((one) => one.code === set)?.found ?? null;

/** How many icons of the search have come, which is where its next page starts. */
export const cameSoFar = (state: IconSearchState): number => state.found?.icons.length ?? 0;

/** Whether the search has more icons than have come. */
export const hasMoreIcons = (state: IconSearchState): boolean =>
    state.found !== null && cameSoFar(state) < (foundIn(state, state.set) ?? 0);

const handlers: {
    readonly [K in IconSearchEventType]: (state: IconSearchState, event: IconSearchEvent<K>) => IconSearchState
} = {
    typed: (state, { words }) => ({ ...state, words, asking: true, failure: null }),
    choseSet: (state, { set }) => ({ ...state, set, found: null, asking: true, failure: null }),
    asking: (state) => ({ ...state, asking: true, failure: null }),
    found: (state, { from, words, answer, chosen }) => ({
        ...state,
        chosen: chosen ?? state.chosen,
        sets: answer.sets,
        found: {
            words,
            look: answer.look,
            icons: from === 0 ? answer.icons : [...(state.found?.icons ?? []), ...answer.icons],
        },
        asking: false,
        failure: null,
    }),
    failed: (state, { from, failure }) =>
        ({ ...state, found: from === 0 ? null : state.found, asking: false, failure }),
};

function reduceIconSearch<K extends IconSearchEventType>(state: IconSearchState, event: IconSearchEvent<K>): IconSearchState {
    return handlers[event.type](state, event);
}

/** The reducer the drawer's hook holds: every event of the drawer. */
export const iconSearchReducer = (state: IconSearchState, event: IconSearchEvent): IconSearchState =>
    reduceIconSearch(state, event);
