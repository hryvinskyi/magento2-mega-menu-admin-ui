/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the drawer of icons to the search: it asks as the drawer opens, once a person has stopped typing, as soon as
 * they turn to another set, and once more for each further page.
 *
 * A search goes through one latest request, and other words give up the request in flight before their own is sent, so
 * an answer for words nobody is looking for any more never reaches the screen. The icon the part has now is asked for
 * with the first page, and with the next until it has come. Why a search failed goes to the logger; the person reads
 * the drawer's own words.
 */
import { useEffect, useMemo, useReducer, useRef } from 'preact/hooks';
import { createLatestRequest, settle } from '@hryvinskyi/admin-ui';
import { SEARCH_AFTER_MS } from '../application/adding.ts';
import {
    cameSoFar,
    iconSearchReducer,
    openIconSearch,
    type ChosenIcon,
    type IconSearchState,
} from '../application/icon-search.ts';
import type { FoundIcons, IconFinding } from '../application/ports.ts';
import type { IconOpening } from '../domain/icons.ts';
import type { IconPorts } from './icon-ports.ts';

const UNFOUND = 'The icons of the shop could not be read.';

/** What a person can do in the drawer. */
export interface IconSearchActions {
    /** Looks for other words; the shop is asked once they stop typing. */
    type(words: string): void;
    /** Looks for the same words in another set. */
    turnTo(set: string): void;
    /** Asks for the icons after those that have come: the next page, or the first again after a search that failed. */
    goOn(): void;
}

export interface IconSearchControls {
    readonly state: IconSearchState;
    readonly actions: IconSearchActions;
}

export function useIconSearch(
    finding: IconFinding,
    opening: IconOpening,
    { timers, logger }: Pick<IconPorts, 'timers' | 'logger'>
): IconSearchControls {
    const [state, dispatch] = useReducer(iconSearchReducer, opening.set, openIconSearch);
    const latest = useRef(state);
    latest.current = state;
    // The icon the part has now, until the shop has said what it is drawn by.
    const wanted = useRef(opening);
    const waiting = useRef<(() => void) | null>(null);
    const request = useMemo(
        () => createLatestRequest((error: unknown): void => logger.error(UNFOUND, error)),
        [logger]
    );

    const actions = useMemo(() => {
        const chosenNow = async (signal: AbortSignal): Promise<ChosenIcon | null> => {
            const { set, name } = wanted.current;
            const named = name === null ? null : await finding.named(set, name, signal);

            return named === null ? null : { set, icon: named.icon };
        };
        const ask = (set: string, typed: string, from: number): void => {
            const words = typed.trim();
            waiting.current?.();
            dispatch({ type: 'asking' });
            void request
                .run((signal): Promise<[FoundIcons, ChosenIcon | null]> =>
                    Promise.all([finding.find({ set, words, from }, signal), chosenNow(signal)]))
                .then((outcome) => settle(outcome, {
                    done: ([answer, chosen]) => {
                        wanted.current = { ...wanted.current, name: null };
                        dispatch({ type: 'found', from, words, answer, chosen });
                    },
                    failed: (failure) => dispatch({ type: 'failed', from, failure }),
                }));
        };

        return {
            type: (words: string): void => {
                waiting.current?.();
                request.cancel();
                dispatch({ type: 'typed', words });
                waiting.current = timers.after(SEARCH_AFTER_MS, () => ask(latest.current.set, words, 0));
            },
            turnTo: (set: string): void => {
                dispatch({ type: 'choseSet', set });
                ask(set, latest.current.words, 0);
            },
            goOn: (): void => ask(latest.current.set, latest.current.words, cameSoFar(latest.current)),
        };
    }, [finding, timers, request]);

    useEffect(() => {
        actions.goOn();

        return (): void => {
            request.cancel();
            waiting.current?.();
        };
    }, [actions, request]);

    return { state, actions };
}
