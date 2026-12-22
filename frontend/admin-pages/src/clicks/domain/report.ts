/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

export type Device = 'all' | 'phone' | 'wide';
export type Range = 7 | 30 | 90;

/** What stands in for a heading where a link has none, or nothing where its path says it all. */
export type Place = '' | 'bar' | 'tab' | 'banner' | 'links' | 'products';

export interface Destination {
    readonly top: string;
    readonly link: string;
    readonly title: string;
    readonly barTitle: string;
    /** The names from the bar item down to the heading the link stands under. */
    readonly path: readonly string[];
    readonly place: Place;
}

/** One number for each day on each kind of screen, the last of them for the last day of the report. */
export interface Series {
    readonly wide: readonly number[];
    readonly phone: readonly number[];
}

/** A version that was live; one the shop no longer keeps has neither a name nor a number. */
export interface Version {
    readonly id: number;
    readonly name: string;
    readonly number: number | null;
    readonly campaign: boolean;
}

export interface Counted {
    readonly to: string;
    /** The first day with a click. */
    readonly since: string;
    /** The report is of today so far, as no day is over yet. */
    readonly today: boolean;
    readonly clicks: Series;
    readonly links: readonly (Series & { readonly top: string; readonly link: string })[];
    readonly openings: { readonly since: string | null; readonly opens: Series; readonly followed: Series };
    /** The id of the version live on each day. */
    readonly live: readonly number[];
    readonly versions: readonly Version[];
}

const DAY = 86400000;
const before = (day: string, days: number) => new Date(Date.parse(day) - days * DAY).toISOString().slice(0, 10);
const add = (numbers: readonly number[]) => numbers.reduce((sum, number) => sum + number, 0);
const screens: Record<Device, (series: Series) => readonly number[]> = {
    all: ({ wide, phone }) => wide.map((clicks, day) => clicks + (phone[day] ?? 0)),
    phone: ({ phone }) => phone,
    wide: ({ wide }) => wide,
};

/** The last days of a series; one shorter than that has nothing in the days it lacks. */
function last(numbers: readonly number[], days: number) {
    const found = numbers.slice(-days);
    return [...Array<number>(days - found.length).fill(0), ...found];
}

/** How often a submenu was opened and followed; a number that began later says the day it is counted from. */
function openings({ openings: { since, opens, followed }, to }: Counted, from: string, days: number, device: Device) {
    const sum = (series: Series) => add(last(screens[device](series), days));
    const count = since !== null && since <= to ? sum(opens) : null;
    return {
        count,
        share: count ? Math.min(1, sum(followed) / count) : null,
        from: since !== null && since > from ? since : null,
    };
}

/** The last item of the ranking, and how many times over the first one earns its place where that says something. */
function leastUsed(ranking: readonly { readonly title: string; readonly clicks: number }[]) {
    const leader = ranking[0], least = ranking.at(-1);
    if (!leader || !least) return null;
    const times = least.clicks ? Math.round(leader.clicks / least.clicks) : 0;
    return { title: least.title, clicks: least.clicks, leader: leader.title, times: times > 1 ? times : null };
}

export function report(counted: Counted, destinations: readonly Destination[], range: Range, device: Device) {
    const { to, since, today, versions } = counted;
    const length = Math.min(range, counted.clicks.wide.length);
    const compared = counted.clicks.wide.length >= 2 * range;
    const all = screens[device](counted.clicks);
    const current = last(all, length), earlier = last(all, 2 * length);
    const byId = new Map(versions.map(version => [version.id, version]));
    const lives = last(counted.live, length);
    const days = current.map((clicks, index) => ({
        day: before(to, length - 1 - index), prior: before(to, length - 1 - index + range), clicks,
        before: compared ? earlier[index] ?? 0 : null, live: byId.get(lives[index] ?? 0) ?? null,
    }));
    const total = add(current), previous = compared ? add(earlier.slice(0, length)) : null;
    const phones = add(last(counted.clicks.phone, length));

    const key = (top: string, link: string) => JSON.stringify([top, link]);
    const listed = new Map(destinations.map(link => [key(link.top, link.link), link]));
    const found = new Map(counted.links.map(link => [key(link.top, link.link), link]));
    const none: Series = { wide: [], phone: [] };
    const links = [...listed].map(([id, destination]) => {
        const series = found.get(id) ?? none;
        const counts = last(screens[device](series), length);
        const onPhones = add(last(series.phone, length));
        return { ...destination, counts, clicks: add(counts), phones: onPhones, all: onPhones + add(last(series.wide, length)) };
    });
    const items = new Map(destinations.map(({ top, barTitle }) => [top, { top, title: barTitle, clicks: 0 }]));
    const goneCounts = last([], length);
    for (const link of counted.links) {
        const counts = last(screens[device](link), length);
        const item = items.get(link.top);
        if (item) item.clicks += add(counts);
        if (!listed.has(key(link.top, link.link))) counts.forEach((clicks, day) => { goneCounts[day] = (goneCounts[day] ?? 0) + clicks; });
    }
    const ranking = [...items.values()].sort((a, b) => b.clicks - a.clicks);
    const from = before(to, length - 1);
    return {
        device, range, today, since, from, to, short: length < range,
        priorFrom: before(to, length - 1 + range), priorTo: before(to, range),
        days, total, previous,
        /** The change against the days before, to a tenth of a percent, as it is said. */
        delta: previous ? Math.round((total - previous) / previous * 1000) / 1000 : null,
        phones, all: phones + add(last(counted.clicks.wide, length)),
        openings: openings(counted, from, length, device),
        ranking, least: leastUsed(ranking), links,
        /** Clicks of links that are no longer in the menu, in all and for each day; the total holds them too. */
        gone: add(goneCounts), goneCounts,
    };
}

export type Report = ReturnType<typeof report>;
export type Day = Report['days'][number];
export type LinkCounts = Report['links'][number];
export type Order = 'title' | 'clicks' | 'phones';

/** A link nobody clicked has no share, which stands below a share of nothing. */
const share = (row: LinkCounts) => (row.all ? row.phones / row.all : -1);
const orders: Record<Order, (a: LinkCounts, b: LinkCounts) => number> = {
    title: (a, b) => a.title.localeCompare(b.title),
    clicks: (a, b) => b.clicks - a.clicks,
    phones: (a, b) => share(b) - share(a),
};
export const sorted = (links: readonly LinkCounts[], order: Order, reverse: boolean) =>
    [...links].sort((a, b) => (reverse ? -1 : 1) * orders[order](a, b));
