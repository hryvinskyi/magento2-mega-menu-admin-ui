/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { MenuVersion, WordedMoment } from './domain/menu-versions.ts';

export interface Dates {
    readonly startsAt: string;
    readonly endsAt: string;
}
export interface WindowDates extends Dates {
    readonly id: number;
    readonly name: string;
}

/** The moment the shop's database writes in UTC. */
const instant = (at: string): number => Date.parse(at.includes(' ') ? at.replace(' ', 'T') + 'Z' : at);

/** Magento prints UTC instants. Controls and requests use the shop's wall clock. */
export function shopTime(at: string, zone: string): string {
    const formatted = new Intl.DateTimeFormat('sv-SE', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
    return formatted.format(instant(at)).replace(' ', 'T');
}

export function datesOf(version: MenuVersion, zone: string): Dates | null {
    if (!version.startsAt || !version.endsAt) return null;
    return { startsAt: shopTime(version.startsAt.at, zone), endsAt: shopTime(version.endsAt.at, zone) };
}

/**
 * Whether a campaign has no regular menu to be laid over: none is live and none is set for a time. It shows nowhere
 * until there is one, whatever its dates.
 */
export const campaignsWait = (live: object | number | null, pending: WordedMoment | null): boolean =>
    live === null && pending === null;

/** The dated campaigns that are not over at a moment: the ones laid over whatever the regular menu becomes then. */
export const campaignsAhead = (versions: readonly MenuVersion[], now: string): { name: string; startsAt: WordedMoment }[] =>
    versions.flatMap(({ kind, name, startsAt, endsAt }) =>
        kind === 'campaign' && startsAt && endsAt && instant(endsAt.at) > instant(now) ? [{ name, startsAt }] : []);

export function tomorrow(now: string): string {
    const day = Date.parse(now.slice(0, 10) + 'T00:00Z') + 86400000;
    return new Date(day).toISOString().slice(0, 10) + 'T06:00';
}

export const publishError = (at: string, now: string) => !complete(at) || at <= now ? 'ahead' : null;
const complete = (at: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at);

export function campaignError({ startsAt, endsAt }: Dates, now: string) {
    if (!complete(startsAt) || !complete(endsAt)) return 'both';
    if (endsAt <= startsAt) return 'order';
    return endsAt <= now ? 'over' : null;
}

export function meeting(own: WindowDates, windows: readonly WindowDates[]) {
    const others = windows.filter(other => other.id !== own.id);
    const overlap = others.find(other => other.startsAt < own.endsAt && own.startsAt < other.endsAt);
    if (overlap) return { relation: 'overlaps', other: overlap };
    const other = others.find(one => one.startsAt === own.endsAt || one.endsAt === own.startsAt);
    return other ? { relation: other.startsAt === own.endsAt ? 'follows' : 'precedes', other } : null;
}

/** The words of the button that publishes; `day` writes a day of the calendar. */
export function runButton(when: string | null, day: (day: string) => string) {
    if (when === null) return { key: 'editor.publish.confirm', icon: 'bolt', args: [] };
    if (when === 'campaign') return { key: 'editor.publish.schedule', icon: 'event', args: [] };
    return { key: 'schedule.laterButton', icon: 'event', args: [day(when.slice(0, 10)), when.slice(11)] };
}
