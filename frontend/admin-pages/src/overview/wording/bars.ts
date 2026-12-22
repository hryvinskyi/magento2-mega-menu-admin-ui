/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Facts } from '../document.ts';
import { answers, estimated, measured, type Bar, type Fix, type Ruler } from '../../shared/domain/fit.ts';
import { sentences, some, type Words } from './words.ts';

/** Where a row of the desk leads: the menu's editor, at a version of it, or the suggestions for a store view. */
export type Target = { readonly page: 'editor'; readonly version: number | null; readonly store?: number }
    | { readonly page: 'suggestions'; readonly store: number }
    | { readonly page: 'versions' };
export interface Row {
    readonly icon: 'warning' | 'info';
    readonly title: string;
    readonly detail: string;
    /** The phrase of the button. */
    readonly action: string;
    readonly target: Target;
}

interface Bars {
    readonly bars: readonly Bar[];
    readonly views: readonly { readonly id: number; readonly name: string }[];
    readonly campaigns: Facts['campaigns'];
    readonly fixes: readonly Fix[];
    readonly ruler: Ruler;
}
interface Wrapped extends ReturnType<typeof measured> {
    readonly bar: Bar;
    readonly name: string;
    readonly estimated: boolean;
}

/** Under this width a screen is a tablet's rather than a small laptop's. */
const LAPTOP = 1024;
const ROWS = 3;

/** Whether two bars start on the same screen with the same room, so one sentence can speak of both. */
const alike = (one: Wrapped, other: Wrapped) =>
    one.bar.viewport === other.bar.viewport && one.bar.room === other.bar.room;

/** The widths of several store views in one breath: "English needs about 972 px, Deutsch 1,044". */
function needs(wrapped: readonly Wrapped[], words: Words) {
    const { t, n, list } = words;
    return list(some(wrapped.map(({ name, width }, index) =>
        t(index ? 'overview.wrap.also' : 'overview.wrap.needs', name, n(Math.round(width)))), words));
}

/** Said right after widths that were measured in another font than their bar's; nothing for the others. */
const doubt = (told: readonly Wrapped[], { t }: Words) => (told.some(one => one.estimated) ? t('bar.estimated') : '');

function campaignRow(wrapped: readonly Wrapped[], first: Wrapped, campaign: Facts['campaigns'][number], words: Words): Row {
    const { t, tn, n } = words;
    const { bar } = first;
    const { grown } = wrapped.reduce((most, one) => (one.width > most.width ? one : most), first);
    const room = [needs(wrapped, words), n(bar.room)] as const;
    const why = () => {
        if (!grown) return t('overview.wrap.all', ...room);
        return grown.was === null ? t('overview.wrap.added', grown.title, ...room)
            : t('overview.wrap.wider', grown.title, grown.was, ...room);
    };
    const left = () => (campaign.days ? tn('overview.wrap.days', campaign.days) : t('overview.wrap.today'));
    return {
        icon: 'warning',
        title: campaign.live ? t('overview.wrap.live', campaign.name, bar.viewport)
            : t('overview.wrap.due', campaign.name, campaign.day, bar.viewport),
        detail: campaign.live
            ? sentences(t('overview.wrap.now'), why(), doubt(wrapped, words), t(bar.viewport < LAPTOP ? 'overview.wrap.tablets' : 'overview.wrap.laptops'))
            : sentences(why(), doubt(wrapped, words), left()),
        action: t('overview.open'),
        target: { page: 'editor', version: campaign.id, store: bar.view },
    };
}

function viewRow(one: Wrapped, { fixes, ruler }: Bars, words: Words): Row {
    const { bar, name, width } = one;
    const { t, n } = words;
    const fix = fixes.find(suggested => answers(bar, suggested, ruler.width));
    return {
        icon: 'warning',
        title: t('overview.wrap.view', name, bar.viewport),
        detail: sentences(t('overview.wrap.need', n(Math.round(width)), n(bar.room)), doubt([one], words),
            fix ? t('overview.wrap.' + fix.kind, fix.current, fix.proposed) : ''),
        action: t(fix ? 'overview.ideasOpen' : 'overview.open'),
        target: fix ? { page: 'suggestions', store: bar.view } : { page: 'editor', version: null, store: bar.view },
    };
}

/** Bars that take two lines: one row for each campaign, its store views together, then the regular menu's store views. */
export function wrapRows(facts: Bars, words: Words): Row[] {
    const names = new Map(facts.views.map(view => [view.id, view.name]));
    const wrapped = facts.bars.map((bar): Wrapped => ({
        bar, name: names.get(bar.view) ?? '', estimated: estimated(bar, facts.ruler), ...measured(bar, facts.ruler.width),
    })).filter(one => one.wraps);
    const rows = facts.campaigns.flatMap(campaign => {
        const own = wrapped.filter(({ bar, width, usual }) => bar.campaign === campaign.id && width > usual);
        return own.filter(one => own.find(other => alike(one, other)) === one)
            .map(first => campaignRow(own.filter(one => alike(first, one)), first, campaign, words));
    });
    const regular = wrapped.filter(({ bar }) => bar.campaign === null);
    const [first] = regular;
    if (first && regular.length > ROWS) {
        rows.push({
            icon: 'warning', title: words.tn('overview.wrap.views', regular.length, first.bar.viewport),
            detail: sentences(words.t('overview.wrap.all', needs(regular, words), words.n(first.bar.room)), doubt(regular, words)),
            action: words.t('overview.open'), target: { page: 'editor', version: null, store: first.bar.view },
        });
        return rows;
    }
    return [...rows, ...regular.map(one => viewRow(one, facts, words))];
}
