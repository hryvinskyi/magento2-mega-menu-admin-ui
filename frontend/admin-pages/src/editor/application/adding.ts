/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where the drawer that adds to a menu stands: what is being looked for, which page of it was asked for, what has
 * been found so far, and what was added last.
 *
 * Two rules hold over the searching, and both are here rather than in the screen:
 *
 * - **other words start again.** What was found for the words before them is gone, and the next answer is the first
 *   page of the new search, so a list never mixes two searches;
 * - **a further page is added to what is shown.** "More" means more of the same search, and what a person is
 *   already reading stays where it is — while the page is on its way as well.
 *
 * Nothing here reaches the server: the screen's hook asks the search and tells this what came back.
 */
import type { RequestFailure } from '@hryvinskyi/admin-ui';
import type { FoundThing } from './ports.ts';

/** How long after the last keystroke the shop is asked, so a typed word is one search. */
export const SEARCH_AFTER_MS = 350;

/** The number of the first page of a search, as the server counts them. */
export const FIRST_PAGE = 1;

interface Standings {
    /** Nothing has been looked for yet, or the words changed and nothing has come back for them. */
    idle: Record<never, never>;
    /** A page is on its way; what is already shown stays shown. */
    searching: { readonly things: readonly FoundThing[]; readonly more: boolean };
    /** A page came back. */
    found: { readonly things: readonly FoundThing[]; readonly more: boolean };
    /** The search could not be run. */
    failed: { readonly failure: RequestFailure };
}

export type SearchStandingKind = keyof Standings;

export type SearchStanding<K extends SearchStandingKind = SearchStandingKind> =
    { [P in K]: { readonly kind: P } & Standings[P] }[K];

/** Where the drawer stands. */
export interface AddingState {
    /** What is typed in the search, as it was typed. */
    readonly words: string;
    /** The page of the search that was asked for last. */
    readonly page: number;
    readonly standing: SearchStanding;
    /** The name of the thing added last, so the drawer says so; null when nothing has been added. */
    readonly added: string | null;
}

interface Events {
    /** Other words were typed. */
    typed: { readonly words: string };
    /** Another page of the same search was asked for. */
    wantsMore: Record<never, never>;
    /** The page that was asked for is on its way. */
    searching: Record<never, never>;
    found: { readonly things: readonly FoundThing[]; readonly more: boolean };
    failed: { readonly failure: RequestFailure };
    /** Something was added to the menu. */
    added: { readonly name: string };
}

export type AddingEventType = keyof Events;

export type AddingEvent<K extends AddingEventType = AddingEventType> =
    { [P in K]: { readonly type: P } & Events[P] }[K];

/** The drawer as it opens: nothing looked for, nothing added. */
export const openAdding = (): AddingState => ({
    words: '',
    page: FIRST_PAGE,
    standing: { kind: 'idle' },
    added: null,
});

/** The things on the screen now; none while nothing has come back for the words. */
export const shownThings = (state: AddingState): readonly FoundThing[] => {
    const standing = state.standing;

    return standing.kind === 'searching' || standing.kind === 'found' ? standing.things : [];
};

/** Whether another page of the search follows what is shown. */
export const hasMoreThings = (state: AddingState): boolean =>
    state.standing.kind === 'found' && state.standing.more;

const handlers: { readonly [K in AddingEventType]: (state: AddingState, event: AddingEvent<K>) => AddingState } = {
    typed: (state, event) => ({
        ...state,
        words: event.words,
        page: FIRST_PAGE,
        standing: { kind: 'idle' },
        added: null,
    }),
    wantsMore: (state) => ({ ...state, page: state.page + 1 }),
    searching: (state) => ({ ...state, standing: { kind: 'searching', things: shownThings(state), more: false } }),
    found: (state, event) => ({
        ...state,
        standing: {
            kind: 'found',
            things: state.page === FIRST_PAGE ? event.things : [...shownThings(state), ...event.things],
            more: event.more,
        },
    }),
    failed: (state, event) => ({ ...state, standing: { kind: 'failed', failure: event.failure } }),
    added: (state, event) => ({ ...state, added: event.name }),
};

function reduceAdding<K extends AddingEventType>(state: AddingState, event: AddingEvent<K>): AddingState {
    return handlers[event.type](state, event);
}

/** The reducer the drawer's hook holds: every event of the drawer. */
export const addingReducer = (state: AddingState, event: AddingEvent): AddingState => reduceAdding(state, event);
