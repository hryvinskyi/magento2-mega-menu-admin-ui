/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where the Menus page stands: its list is loading, ready with the menus, or could not be loaded, with why. The page
 * opens on the menus it was printed with, or on the failure when they do not read as its document. Reading them
 * again shows the loading state until the answer, then the answer whole, or the failure: a request that fails, runs
 * out of time or answers anything but the document leaves no half-read list behind. Every event has its own handler
 * in an exhaustive map.
 */
import { failureOf, settle, type LatestRequest, type RequestFailure } from '@hryvinskyi/admin-ui';
import type { MenusData } from '../domain/model.ts';
import type { MenusPageClient } from './ports.ts';

interface MenusStates {
    loading: Record<never, never>;
    ready: { readonly data: MenusData };
    failed: { readonly failure: RequestFailure };
}

export type MenusStatus = keyof MenusStates;

export type MenusPageState<S extends MenusStatus = MenusStatus> =
    { [P in S]: { readonly status: P } & MenusStates[P] }[S];

interface MenusEvents {
    retried: Record<never, never>;
    loaded: { readonly data: MenusData };
    failed: { readonly failure: RequestFailure };
}

export type MenusEvent<K extends keyof MenusEvents = keyof MenusEvents> =
    { [P in K]: { readonly type: P } & MenusEvents[P] }[K];

const handlers: { [K in keyof MenusEvents]: (state: MenusPageState, event: MenusEvent<K>) => MenusPageState } = {
    retried: () => ({ status: 'loading' }),
    loaded: (_state, event) => ({ status: 'ready', data: event.data }),
    failed: (_state, event) => ({ status: 'failed', failure: event.failure }),
};

export function reduceMenus<K extends keyof MenusEvents>(state: MenusPageState, event: MenusEvent<K>): MenusPageState {
    return handlers[event.type](state, event);
}

/** The reducer the page's hook holds: every event of the page. */
export const menusReducer = (state: MenusPageState, event: MenusEvent): MenusPageState => reduceMenus(state, event);

/** The page as it opens: the menus it was printed with, or the failure, reported with why. */
export function openMenus(client: MenusPageClient, report: (error: unknown) => void): MenusPageState {
    try {
        return { status: 'ready', data: client.printed() };
    } catch (error) {
        report(error);
        return { status: 'failed', failure: failureOf(error) };
    }
}

/**
 * Reads the menus again through the page's one latest request: a newer reading replaces this one, whose answer is
 * then dropped.
 */
export function reloadMenus(client: MenusPageClient, request: LatestRequest, dispatch: (event: MenusEvent) => void): Promise<void> {
    dispatch({ type: 'retried' });
    return request.run((signal) => client.read(signal)).then((outcome) => settle(outcome, {
        done: (data) => dispatch({ type: 'loaded', data }),
        failed: (failure) => dispatch({ type: 'failed', failure }),
    }));
}
