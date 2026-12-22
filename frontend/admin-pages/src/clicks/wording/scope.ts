/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Report } from '../domain/report.ts';
import { sentences, type Words } from './words.ts';

interface Scope {
    readonly menu: string;
    readonly report: Report;
    /** The store views of the selection that do not count now, by name. */
    readonly paused: readonly string[];
}

/** Which menu and days the page is about, and why they are fewer than the filter asks for. */
export function scopeLine({ menu, report, paused }: Scope, { t, tn, list, day }: Words) {
    const { from, to, since, short, today, days } = report;
    const slice = () => {
        if (today) return t('clicks.scope.today', menu, day(to));
        if (!short) return t('clicks.scope', menu, day(from), day(to));
        return days.length === 1 ? t('clicks.scope.day', menu, day(to), day(since))
            : tn('clicks.scope.short', days.length, menu, day(from), day(to), day(since));
    };
    return sentences(slice(), paused.length ? t('clicks.scope.paused', list(paused)) : '');
}
