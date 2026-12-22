/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Bar, Ruler } from '../../shared/domain/fit.ts';
import type { Report } from '../domain/report.ts';
import { partOf, shortOfRoom } from '../domain/short-bar.ts';
import { sentences, type Words } from './words.ts';

/** A suggestion that rests on the shop's numbers; one that moves an item says which part goes under what. */
export interface Idea {
    readonly part: string;
    readonly into: string;
    readonly title: string;
    readonly text: string;
}
interface Grounds {
    readonly report: Report;
    /** The bar of each store view of the slice that shows the menu. */
    readonly bars: readonly Bar[];
    /** The strongest first. */
    readonly ideas: readonly Idea[];
    readonly views: readonly { readonly id: number; readonly name: string }[];
    /** Null until the fonts of the bars are here or known not to come. */
    readonly ruler: Ruler | null;
}

/** Fewer clicks than this in the whole menu say nothing about one item. */
const ENOUGH = 100;
/** An item with no more of the clicks than this, in percent, is hardly used. */
const HARDLY = 1;

function leastUsed({ report, bars, views, ruler }: Grounds, idea: Idea | null, words: Words) {
    const { ranking, total, days } = report;
    const { t, tn, n, weekday } = words;
    const least = ranking.at(-1), last = days.at(-1);
    if (!least || !last || ranking.length < 2 || !total) return null;
    const short = ruler && shortOfRoom(bars, least.top, ruler);
    const view = views.find(({ id }) => id === short?.view)?.name;
    const place = () => {
        if (view) return idea ? t('clicks.quiet.frees', idea.into, view) : t('clicks.quiet.short', view);
        return idea ? t('clicks.quiet.into', idea.into) : '';
    };
    const hardly = total >= ENOUGH && least.clicks * 100 <= total * HARDLY;
    return {
        title: t(hardly ? 'clicks.quiet' : 'clicks.quiet.least', least.title),
        text: sentences(days.length === 1 ? tn('clicks.quiet.day', least.clicks, weekday(last.day))
            : tn('clicks.quiet.days', least.clicks, n(days.length)), place(),
        view && short?.estimated ? t('bar.estimated') : ''),
    };
}

/** What is worth a look: the least used item of the bar, and the strongest suggestion not told beside it already. */
export function hintsOf(grounds: Grounds, words: Words) {
    const { report: { ranking }, bars, ideas } = grounds;
    const part = partOf(bars, ranking.at(-1)?.top ?? '');
    const move = ideas.find(idea => idea.part !== '' && idea.part === part) ?? null;
    const quiet = leastUsed(grounds, move, words);
    const strongest = ideas.find(idea => !quiet || idea !== move);
    return [...(quiet ? [quiet] : []), ...(strongest ? [{ title: strongest.title, text: strongest.text }] : [])];
}
