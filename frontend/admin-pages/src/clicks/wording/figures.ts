/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Report } from '../domain/report.ts';
import { sentences, type Words } from './words.ts';

export function totalNote({ previous, range, priorFrom, priorTo, since }: Report, { t, n, day }: Words) {
    return previous === null ? t('clicks.noEarlier', day(since))
        : t('clicks.against', n(previous), n(range), day(priorFrom), day(priorTo));
}

export function openingsNote({ openings: { count, share, from } }: Report, { t, day, percent }: Words) {
    if (count === null) return from ? t('clicks.opens.later', day(from)) : t('clicks.opens.never');
    const followed = () => {
        if (share === null) return t('clicks.opens.none');
        return share === 1 ? t('clicks.opens.all') : t('clicks.opens.share', percent(share, 0));
    };
    return sentences(followed(), from ? t('clicks.opens.since', day(from)) : '');
}

export function leastNote({ least, total }: Report, { t, tn, n, percent }: Words) {
    if (!least) return t('clicks.noItems');
    if (!total) return t('clicks.noHits');
    return sentences(tn('clicks.leastNote', least.clicks, percent(least.clicks / total)),
        least.times === null ? '' : t('clicks.outearned', least.leader, n(least.times)));
}
