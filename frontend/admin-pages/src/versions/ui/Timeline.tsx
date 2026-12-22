/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useMemo } from 'preact/hooks';
import { Card, useKit, usePage } from '@hryvinskyi/admin-ui';
import { dayWords } from '../../shared/day-words.ts';
import { daysBetween, lanesOf, localDay, plusDays, type Run } from '../domain/timeline.ts';
import type { Facts } from '../adapters/document.ts';
import { nameOf } from './wording.ts';

const percent = (fraction: number) => fraction * 100 + '%';

/** What the chart says of its campaigns: how they meet, or why none is drawn or shows. */
function campaignsNote({ versions, liveVersion }: Facts, drawn: number): string {
    const some = versions.some(({ kind }) => kind === 'campaign');
    if (liveVersion === null) return some ? 'versions.campaignsWait' : 'versions.noCampaignYet';
    if (drawn) return 'versions.overlap';
    return some ? 'versions.noCampaignNow' : 'versions.noCampaign';
}

export function Timeline({ data }: { data: Facts }) {
    const { t, tn } = usePage().translator;
    const { locale } = useKit();
    const plot = useMemo(() => lanesOf(data.versions, data.today, data.zone), [data]);
    const date = dayWords(locale, data.today);
    const weekday = dayWords(locale, data.today, true);
    const lanes = [
        { name: t('versions.current'), runs: plot.live },
        { name: t('versions.regular'), runs: plot.regular },
        ...plot.campaigns.map(run => ({ name: run.version.name, runs: [run] })),
    ];
    const today = percent(daysBetween(plot.start, data.today) / plot.span);
    const weeks = Array.from({ length: plot.span / 7 }, (_, index) => index * 7);
    // A tick says its year where the year is not that of the tick before it.
    const ticks = weeks.filter(offset => offset % 14 === 0).map(offset => ({ offset, day: plusDays(plot.start, offset) }));
    function segment({ version, from, to }: Run, lane: number) {
        const left = plot.position(from);
        const right = plot.position(to);
        const start = left === 0 ? plot.start : localDay(from, data.zone);
        const end = right === 1 ? plot.end : localDay(to, data.zone);
        const over = to <= data.now.at;
        const open = version.kind === 'regular' && right === 1;
        const title = nameOf(version, t);
        const range = open ? t('versions.onwards', weekday(start))
            : t('versions.datesRange', weekday(start), weekday(end));
        const count = daysBetween(start, end);
        const duration = open ? t('versions.openEnd') : count ? tn('versions.days', count) : t('versions.lessDay');
        const status = t(over ? 'versions.was' : from <= data.now.at ? 'versions.is' : 'versions.soon');
        const label = version.kind === 'campaign' ? version.name : lane === 1
            ? t('versions.short', version.number ?? '') : t('versions.barVersion', t('versions.regular'), version.number ?? '');
        return <span class="mm-chart__segment" data-kind={version.kind} data-over={over ? 'yes' : 'no'}
            key={from} tabIndex={0} role="img" aria-label={[title, range, duration, status].join(', ')}
            style={{ left: percent(left), width: 'max(1px, calc(' + percent(right - left) + ' - 2px))' }}>
            {lane < 2 && <span class="mm-chart__label"><span style={{ minWidth: label.length * 6.4 + 16 }}>{label}</span></span>}
            <span class="mm-chart__tip" aria-hidden="true" data-align={left < .15 ? 'left' : right > .85 ? 'right' : 'center'}>
                <strong>{title}</strong>{range}<span>{duration} · {status}</span>
            </span>
        </span>;
    }
    return <div class="mm-chart">
        <Card icon="view_timeline" title={t('versions.timeline')} flush
            subtitle={t('versions.range', date(plot.start), date(plot.end))}>
            <div class="mm-chart__plot" role="group" aria-label={t('versions.chart', data.menu.name)}>
                <div class="mm-chart__today"><span style={{ left: today }}>{t('versions.today', data.now.day)}</span></div>
                {lanes.map((lane, i) => <div key={i} class="mm-chart__lane" data-top={i === 0 ? 'yes' : 'no'}>
                    <span>{lane.name}</span>
                    <div class="mm-chart__track">
                        {weeks.slice(1).map(offset => <i key={offset} style={{ left: percent(offset / plot.span) }} />)}
                        {lane.runs.map(run => segment(run, i))}
                        <b style={{ left: today }} />
                    </div>
                </div>)}
                <div class="mm-chart__ticks">
                    {ticks.map(({ offset, day }, i) =>
                        <span key={offset} style={{ left: percent(offset / plot.span) }}>
                            {dayWords(locale, ticks[i - 1]?.day ?? data.today)(day)}
                        </span>)}
                </div>
            </div>
            <div class="mm-chart__legend">
                <span>{t('versions.campaignVersion')}</span><span>{t('versions.regular')}</span><span>{t('versions.over')}</span>
                <small>{t(campaignsNote(data, plot.campaigns.length))}</small>
            </div>
        </Card>
    </div>;
}
