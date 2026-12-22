/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Report } from './domain/report.ts';
import { useFormat } from './format.ts';
import { liveName } from './wording/live.ts';

/** The days one under another, the newest first. */
export function DailyTable({ report }: { report: Report }) {
    const words = useFormat();
    const { t, n, day, weekday } = words;
    return <div class="mmc-daily"><table aria-label={t('clicks.trend')}>
        <thead><tr>{['date', 'sort.clicks', 'before', 'version'].map(key =>
            <th key={key} scope="col">{t('clicks.' + key)}</th>)}</tr></thead>
        <tbody>{[...report.days].reverse().map(({ day: date, clicks, prior, before, live }) => <tr key={date}>
            <td>{weekday(date)}</td><td>{n(clicks)}</td>
            <td title={before === null ? undefined : day(prior)}>{before === null ? '–' : n(before)}</td>
            <td>{(live && liveName(live, words)) ?? '–'}</td>
        </tr>)}</tbody>
    </table></div>;
}
