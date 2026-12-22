/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Card } from '@hryvinskyi/admin-ui';
import type { Report } from './domain/report.ts';
import { useFormat } from './format.ts';
import { sentences } from './wording/words.ts';

/** The part of the track the longest bar takes, in percent: the rest is left for its number. */
const LONGEST = 82;

interface Props {
    readonly report: Report;
    readonly selected: string;
    readonly pick: (item: string) => void;
    /** Whether the menu is drawn below, where a picked item is shown. */
    readonly drawn: boolean;
}

/** The items of the bar with their clicks, the most used first; a click on one opens it on the menu below. */
export function Ranking({ report: { ranking, total }, selected, pick, drawn }: Props) {
    const { t, tn, n, percent } = useFormat();
    const leader = ranking[0];
    const length = (clicks: number) => (leader?.clicks ? clicks / leader.clicks * LONGEST : 0) + '%';
    const shareOf = (clicks: number, digits: 0 | 1) => total ? percent(clicks / total, digits) : '–';
    return <Card icon="leaderboard" title={t('clicks.rank')} subtitle={t('clicks.rankNote')} flush>
        <div class="mmc-ranks">{ranking.map(({ top, title, clicks }) => <button key={top} type="button" title={title}
            aria-label={drawn ? tn('clicks.pick', clicks, title) : undefined} aria-pressed={selected === top} onClick={() => pick(top)}>
            <span>{title}</span>
            <span>{clicks > 0 && <i style={{ width: length(clicks) }} />}<b style={{ left: length(clicks) }}>{n(clicks)}</b></span>
            <span>{shareOf(clicks, 1)}</span>
        </button>)}</div>
        <div class="mmc-foot">{leader ? sentences(t('clicks.rankFoot'),
            leader.clicks ? t('clicks.winner', leader.title, shareOf(leader.clicks, 0)) : '') : t('clicks.noItems')}</div>
    </Card>;
}
