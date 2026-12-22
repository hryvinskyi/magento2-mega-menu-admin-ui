/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the row under the editor's header says about the version on the screen, chosen from the facts alone: the badge
 * that says how it stands against what is live, the line that says what is live now or when a campaign takes over,
 * and how each version is named in the choice of the version. The words are the page's; this only says which.
 *
 * A menu is fresh while nothing of it was ever live: neither before the screen opened nor by a publish made on it. A
 * campaign is dated only when it has both its moments; until then it says it has no dates yet. A campaign of a fresh
 * menu waits, whatever its dates, until a publish of the regular menu it is laid over has at least its time.
 */
import type { LiveVersion, MenuVersion, VersionKind, WordedMoment } from '../domain/menu-versions.ts';

/** The facts the row is drawn from. */
export interface VersionStanding {
    /** The version on the screen. */
    readonly opened: MenuVersion;
    /** What was live when the screen opened; null for a menu never published. */
    readonly live: LiveVersion | null;
    /** How many changes the version holds against what is live, as the server counts them. */
    readonly changed: number;
    /** Whether a publish of the regular menu waits for its time. */
    readonly pending: boolean;
    /** Whether the menu has any campaign. */
    readonly campaigns: boolean;
    /** What the place of the menu shows while nothing of this menu is live. */
    readonly meanwhile: Meanwhile;
    /** When a publish made on this screen went live, as the shop says it; null when none was made. */
    readonly publishedAt: WordedMoment | null;
}

/**
 * What shows where the menu will stand until it is published: the theme's own menu, the menu that holds the header, or
 * nothing, where a person puts the menu in a place of their own.
 */
export type Meanwhile =
    | { readonly kind: 'theme' }
    | { readonly kind: 'menu'; readonly name: string }
    | { readonly kind: 'nothing' };

export type VersionBadge =
    | { readonly kind: 'fresh' }
    | { readonly kind: 'scheduled'; readonly from: string; readonly to: string }
    | { readonly kind: 'undated' }
    | { readonly kind: 'changed'; readonly count: number }
    | { readonly kind: 'same' };

export type VersionLine =
    | { readonly kind: 'fresh'; readonly meanwhile: Meanwhile }
    | { readonly kind: 'campaign'; readonly changed: number; readonly from: WordedMoment; readonly to: WordedMoment }
    | { readonly kind: 'campaignUndated'; readonly changed: number }
    | { readonly kind: 'campaignWaits' }
    | { readonly kind: 'live'; readonly since: WordedMoment }
    | { readonly kind: 'liveToday'; readonly since: WordedMoment }
    | { readonly kind: 'liveThis'; readonly since: WordedMoment; readonly campaigns: boolean }
    | { readonly kind: 'liveThisToday'; readonly since: WordedMoment };

/** How one version is named in the choice of the version. */
export type VersionSaying =
    | { readonly kind: 'fresh' }
    | { readonly kind: 'draft' }
    | { readonly kind: 'campaign'; readonly name: string; readonly from: string | null };

export interface VersionChoice {
    readonly id: number;
    readonly saying: VersionSaying;
}

/** The moments a campaign runs between; null until it has both. */
const datesOf = (version: MenuVersion): { readonly from: WordedMoment; readonly to: WordedMoment } | null =>
    (version.startsAt === null || version.endsAt === null ? null : { from: version.startsAt, to: version.endsAt });

const isFresh = (live: LiveVersion | null, publishedAt: WordedMoment | null): boolean =>
    live === null && publishedAt === null;

export function badgeOf(standing: VersionStanding): VersionBadge {
    if (standing.opened.kind === 'campaign') {
        const dates = datesOf(standing.opened);

        return dates === null ? { kind: 'undated' } : { kind: 'scheduled', from: dates.from.date, to: dates.to.date };
    }

    if (isFresh(standing.live, standing.publishedAt)) return { kind: 'fresh' };
    return standing.changed > 0 ? { kind: 'changed', count: standing.changed } : { kind: 'same' };
}

export function lineOf(standing: VersionStanding): VersionLine {
    const { opened, live, changed, pending, campaigns, meanwhile, publishedAt } = standing;
    if (opened.kind === 'campaign') {
        if (isFresh(live, publishedAt) && !pending) {
            return { kind: 'campaignWaits' };
        }
        const dates = datesOf(opened);

        return dates === null ? { kind: 'campaignUndated', changed } : { kind: 'campaign', changed, ...dates };
    }
    if (publishedAt !== null) {
        return changed > 0 ? { kind: 'liveToday', since: publishedAt } : { kind: 'liveThisToday', since: publishedAt };
    }
    if (live === null) {
        return { kind: 'fresh', meanwhile };
    }

    return changed > 0 ? { kind: 'live', since: live.liveFrom } : { kind: 'liveThis', since: live.liveFrom, campaigns };
}

/** How a version of each kind is named, while the menu is fresh or once anything of it is live. */
const sayings: { readonly [K in VersionKind]: (version: MenuVersion, fresh: boolean) => VersionSaying } = {
    draft: (_version, fresh) => (fresh ? { kind: 'fresh' } : { kind: 'draft' }),
    regular: (_version, fresh) => (fresh ? { kind: 'fresh' } : { kind: 'draft' }),
    campaign: (version) => ({ kind: 'campaign', name: version.name, from: version.startsAt?.day ?? null }),
};

/** The versions to choose from, each named as the choice names it. */
export const versionChoices = (
    versions: readonly MenuVersion[],
    live: LiveVersion | null,
    publishedAt: WordedMoment | null
): readonly VersionChoice[] =>
    versions.map((version) => ({ id: version.id, saying: sayings[version.kind](version, isFresh(live, publishedAt)) }));
