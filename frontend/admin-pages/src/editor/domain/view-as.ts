/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The visit the preview is drawn for: which customer group looks, at which page, on which day.
 *
 * A visit starts as the shop's own — the default customer group on the home page on the store's today — and the
 * preview then needs no question asked of the server, because the page's document already carries its address. The day
 * is the store's own today until a person types another, and it is kept as nothing rather than as today's date, so the
 * start stays the start when the store view looked at changes to one in another time zone.
 */

/** The page the preview opens when no other page is chosen. */
export const HOME_PAGE = 'home';

export interface ViewAs {
    readonly groupId: number;
    /** The value of one of the pages a visit may look at. */
    readonly page: string;
    /** A day as `YYYY-MM-DD`; nothing for the store's own today. */
    readonly day: string | null;
}

/** The visit the preview starts as. */
export const startingView = (groupId: number): ViewAs => ({ groupId, page: HOME_PAGE, day: null });

/** The day the visit looks at: the one chosen, else the store's today. */
export const dayLooked = (view: ViewAs, today: string): string => view.day ?? today;

/** Whether the visit is another one than the start, so a person has something to reset. */
export const differsFromStart = (view: ViewAs, start: ViewAs, today: string): boolean =>
    view.groupId !== start.groupId || view.page !== start.page || dayLooked(view, today) !== dayLooked(start, today);

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether the text is a whole year, month and day of the calendar, written `YYYY-MM-DD`. */
export function isDay(text: string): boolean {
    const parts = DAY.exec(text);
    if (parts === null) {
        return false;
    }
    const [, year, month, day] = parts;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));

    return date.toISOString().slice(0, 10) === text;
}

/**
 * The visit with the day a person typed: a whole day is taken (and is the store's own today again when it names it),
 * anything else — a day half typed, nothing at all — leaves the visit as it was.
 */
export function withDay(view: ViewAs, typed: string, today: string): ViewAs {
    if (!isDay(typed)) {
        return view;
    }

    return { ...view, day: typed === today ? null : typed };
}

/** The visit on a page the store view lists: the home page when it does not list the one the visit looks at. */
export const onOfferedPage = (view: ViewAs, offered: readonly string[]): ViewAs =>
    (offered.includes(view.page) ? view : { ...view, page: HOME_PAGE });

/** What tells one visit to one store view from another, so the same one is never asked for twice. */
export const viewKey = (storeId: number, view: ViewAs, today: string): string =>
    `${String(storeId)}|${String(view.groupId)}|${view.page}|${dayLooked(view, today)}`;
