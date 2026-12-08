/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the drawer that adds to a menu to the search: it asks the shop once a person has stopped typing, and once
 * more for each further page they ask for.
 *
 * A search goes through one latest request, so an answer for words nobody is looking for any more can never reach
 * the screen, and closing the drawer gives up whatever is in flight. Why a search failed goes to the logger; the
 * person reads the drawer's own words.
 */
import { useEffect, useMemo, useReducer, useRef } from 'preact/hooks';
import { createLatestRequest, settle, type Logger } from '@hryvinskyi/admin-ui';
import {
    addingReducer,
    FIRST_PAGE,
    openAdding,
    SEARCH_AFTER_MS,
    type AddingState,
} from '../application/adding.ts';
import type { Timers } from '../application/autosave.ts';
import type { ThingSearching } from '../application/ports.ts';

const UNSEARCHED = 'What the shop has could not be searched.';

/** What a person can do in the drawer. */
export interface AddingActions {
    /** Looks for other words; the shop is asked once they stop typing. */
    type(words: string): void;
    /** Asks for the next page of what was found. */
    more(): void;
    /** Says that something of this name was added to the menu. */
    added(name: string): void;
}

export interface AddingControls {
    readonly state: AddingState;
    readonly actions: AddingActions;
}

export interface AddingPorts {
    readonly searching: ThingSearching;
    readonly timers: Timers;
    /** The store view the shop is searched in; null when there is none to search in. */
    readonly storeId: number | null;
}

export function useAdding(ports: AddingPorts, logger: Logger): AddingControls {
    const { searching, timers, storeId } = ports;
    const [state, dispatch] = useReducer(addingReducer, null, openAdding);
    const latest = useRef(state);
    latest.current = state;
    const request = useMemo(
        () => createLatestRequest((error: unknown): void => logger.error(UNSEARCHED, error)),
        [logger]
    );
    const waiting = useRef<(() => void) | null>(null);
    useEffect(() => (): void => {
        request.cancel();
        waiting.current?.();
    }, [request]);

    const actions = useMemo((): AddingActions => {
        // The page is handed over rather than read back: a page asked for in the same breath as the asking is not
        // on the screen yet.
        const ask = (words: string, page: number): void => {
            if (storeId === null || words.trim() === '') {
                return;
            }
            dispatch({ type: 'searching' });
            void request
                .run((signal) => searching.find(words, storeId, page, signal))
                .then((outcome) => settle(outcome, {
                    done: (found) => dispatch({ type: 'found', things: found.things, more: found.more }),
                    failed: (failure) => dispatch({ type: 'failed', failure }),
                }));
        };

        return {
            type: (words: string): void => {
                dispatch({ type: 'typed', words });
                waiting.current?.();
                waiting.current = timers.after(
                    SEARCH_AFTER_MS,
                    () => ask(latest.current.words, FIRST_PAGE)
                );
            },
            more: (): void => {
                dispatch({ type: 'wantsMore' });
                ask(latest.current.words, latest.current.page + 1);
            },
            added: (name: string): void => dispatch({ type: 'added', name }),
        };
    }, [searching, timers, storeId, request]);

    return { state, actions };
}
