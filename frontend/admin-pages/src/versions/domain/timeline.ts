/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { MenuVersion, VersionKind, WordedMoment } from '../../shared/domain/menu-versions.ts';
import { shopTime } from '../../shared/scheduling.ts';

export interface Version extends MenuVersion {
    readonly liveFrom: WordedMoment | null;
    readonly savedAt: WordedMoment;
    readonly savedBy: string;
    readonly number: number | null;
    /** The number of the published version the draft was restored from; null once it was saved again. */
    readonly restoredFrom: number | null;
    /** The version its changes are counted against; null when it is compared with none. */
    readonly comparedWith: number | null;
}
interface Access { readonly change: boolean; readonly publish: boolean }
export type Action = 'edit' | 'open' | 'compare' | 'publish' | 'dates' | 'schedule' | 'unschedule'
    | 'endNow' | 'runAgain' | 'restoreDraft' | 'publishCancel' | 'deleteCampaign';
export type State = 'current' | 'active' | 'draft' | 'undated' | 'pending' | 'scheduled' | 'ended' | 'replaced';
export type Group = 'now' | 'draft' | 'past';
interface Policy { rank: number; group: Group; actions: Action[] }
const policies: Record<State, Policy> = {
    current: { rank: -1, group: 'now', actions: ['edit'] },
    active: { rank: 0, group: 'now', actions: ['compare', 'endNow'] },
    draft: { rank: 1, group: 'draft', actions: ['open', 'compare', 'publish'] },
    undated: { rank: 1, group: 'draft', actions: ['open', 'compare', 'schedule', 'deleteCampaign'] },
    pending: { rank: 2, group: 'now', actions: ['publishCancel'] },
    scheduled: { rank: 2, group: 'now', actions: ['open', 'compare', 'dates', 'unschedule'] },
    ended: { rank: 3, group: 'past', actions: ['runAgain'] },
    replaced: { rank: 3, group: 'past', actions: ['restoreDraft'] },
};
const permissions: Record<Action, keyof Access | 'view'> = {
    edit: 'change', open: 'view', compare: 'view', publish: 'publish', dates: 'publish', schedule: 'publish',
    unschedule: 'publish', endNow: 'publish', runAgain: 'change', restoreDraft: 'publish', publishCancel: 'publish',
    deleteCampaign: 'change',
};
export interface Row {
    version: Version;
    state: State;
    group: Group;
    actions: readonly Action[];
}
export const startOf = (v: Version) => v.startsAt ?? v.liveFrom;
export function rowsOf(versions: readonly Version[], now: string, regular: number | null, may: Access): Row[] {
    const status: Record<VersionKind, (v: Version) => State> = {
        draft: () => 'draft',
        regular: v => v.id === regular ? 'current' : v.liveFrom && v.liveFrom.at > now ? 'pending' : 'replaced',
        campaign: v => !v.startsAt || !v.endsAt ? 'undated'
            : now < v.startsAt.at ? 'scheduled' : now >= v.endsAt.at ? 'ended' : 'active',
    };
    return versions.map(version => {
        const state = status[version.kind](version);
        const { group, actions } = policies[state];
        return { version, state, group, actions: actions.filter(action => {
            const permission = permissions[action];
            // A version that is compared with none has nothing to be drawn beside.
            const possible = action !== 'compare' || version.comparedWith !== null;
            return possible && (permission === 'view' || may[permission]);
        }) };
    }).sort((a, b) => policies[a.state].rank - policies[b.state].rank
        || ((startOf(a.version)?.at ?? '').localeCompare(startOf(b.version)?.at ?? '') * (a.group === 'past' ? -1 : 1))
        || a.version.id - b.version.id);
}

/** Match the shop's inclusive starts, exclusive ends and tie breakers when drawing the schedule. */
export function liveAt(versions: readonly Version[], at: string, omit?: number): Version | undefined {
    let regular: Version | undefined;
    let campaign: Version | undefined;
    for (const v of versions) {
        if (v.id === omit) continue;
        if (v.kind === 'regular' && v.liveFrom && v.liveFrom.at <= at &&
            (!regular?.liveFrom || v.liveFrom.at > regular.liveFrom.at ||
                (v.liveFrom.at === regular.liveFrom.at && (v.number ?? 0) > (regular.number ?? 0)))) regular = v;
        if (v.kind === 'campaign' && v.startsAt && v.endsAt && v.startsAt.at <= at && v.endsAt.at > at &&
            (!campaign?.startsAt || v.startsAt.at > campaign.startsAt.at ||
                (v.startsAt.at === campaign.startsAt.at && v.id > campaign.id))) campaign = v;
    }
    return regular && (campaign ?? regular);
}

export interface Run { version: Version; from: string; to: string }
export function liveRuns(versions: readonly Version[], start: string, end: string): Run[] {
    const events = versions.flatMap(v => [startOf(v)?.at, v.endsAt?.at])
        .filter((at): at is string => !!at && at > start && at < end);
    const runs: Run[] = [];
    let from = start;
    for (const to of [...new Set(events), end].sort()) {
        const version = liveAt(versions, from);
        const last = runs.at(-1);
        if (version && last?.version.id === version.id) last.to = to;
        else if (version) runs.push({ version, from, to });
        from = to;
    }
    return runs;
}

const dayMs = 86400000;
export const plusDays = (date: string, days: number) =>
    new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / dayMs);
export const localDay = (at: string, zone: string) => shopTime(at, zone).slice(0, 10);

export function chartWindow(today: string, zone: string) {
    const start = plusDays(today, -35 - (new Date(today).getUTCDay() + 6) % 7);
    const span = 91;
    const end = plusDays(start, span);
    const position = (instant: string) => {
        const local = shopTime(instant, zone);
        const minutes = Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16));
        return Math.max(0, Math.min(1, (daysBetween(start, local.slice(0, 10)) + minutes / 1440) / span));
    };
    return { start, end, position, span };
}

export function lanesOf(versions: readonly Version[], today: string, zone: string) {
    const chart = chartWindow(today, zone);
    // Include a day on either side for zones whose midnight falls on the adjacent UTC day.
    const from = plusDays(chart.start, -1) + ' 00:00:00';
    const to = plusDays(chart.end, 1) + ' 00:00:00';
    const visible = (run: Run) => chart.position(run.from) < chart.position(run.to);
    const regular = versions.filter(v => v.kind === 'regular');
    const campaigns = versions.flatMap(version => version.startsAt && version.endsAt
        ? [{ version, from: version.startsAt.at, to: version.endsAt.at }] : [])
        .filter(visible).sort((a, b) => a.from.localeCompare(b.from));
    return {
        ...chart, live: liveRuns(versions, from, to).filter(visible),
        regular: liveRuns(regular, from, to).filter(visible), campaigns,
    };
}
