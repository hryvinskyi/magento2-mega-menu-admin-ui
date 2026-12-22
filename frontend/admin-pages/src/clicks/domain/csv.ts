/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { LinkCounts, Report } from './report.ts';

export interface Heads {
    readonly link: string;
    readonly where: string;
    readonly clicks: string;
    /** Names the line that adds up the links that left the menu. */
    readonly gone: string;
}

/** A quoted cell; text a spreadsheet would run as a formula starts with an apostrophe. */
function cell(value: string) {
    const prefix = /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/u.test(value) ? "'" : '';
    return '"' + prefix + value.replaceAll('"', '""') + '"';
}

/** A line for each link with its clicks of every day, as many in all as the report says. */
export function csv(report: Report, heads: Heads, placeOf: (link: LinkCounts) => string): string {
    const line = (title: string, where: string, clicks: number, counts: readonly number[]) =>
        [cell(title), cell(where), clicks, ...counts].join(',');
    return [
        [...[heads.link, heads.where, heads.clicks].map(cell), ...report.days.map(({ day }) => day)].join(','),
        ...report.links.map(link => line(link.title, placeOf(link), link.clicks, link.counts)),
        ...(report.gone ? [line(heads.gone, '', report.gone, report.goneCounts)] : []),
    ].join('\r\n') + '\r\n';
}
