/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useMemo, useState } from 'preact/hooks';
import { axis, labelled } from './domain/axis.ts';
import { runsOf } from './domain/live-runs.ts';
import type { Day, Report } from './domain/report.ts';
import { useFormat } from './format.ts';
import { liveKey, liveLine, liveName, runTitle } from './wording/live.ts';

/** Where the days and the numbers of a report stand in the plot, in percent of its width and height. */
function placed({ days }: Report) {
    const { top, ticks } = axis(Math.max(...days.map(({ clicks, before }) => Math.max(clicks, before ?? 0))));
    const x = (index: number) => days.length === 1 ? 50 : index * 100 / (days.length - 1);
    const y = (count: number) => 100 - count / top * 100;
    const line = (numbers: readonly number[]) =>
        numbers.map((count, index) => (index ? 'L' : 'M') + x(index).toFixed(2) + ' ' + y(count).toFixed(2)).join(' ');
    return { x, y, ticks, current: line(days.map(day => day.clicks)), earlier: line(days.map(day => day.before ?? 0)) };
}

/** A phrase with one of the numbers it holds set in bold. */
function Counted({ phrase, count }: { phrase: string; count: string }) {
    const at = phrase.indexOf(count);
    return at < 0 ? <span>{phrase}</span> : <span>
        {phrase.slice(0, at)}<strong>{count}</strong>{phrase.slice(at + count.length)}
    </span>;
}

function DayTip({ day: { day: date, clicks, prior, before, live }, left, turned }: { day: Day; left: string; turned: boolean }) {
    const words = useFormat();
    const { t, tn, n, day, weekday } = words;
    const name = live && liveName(live, words);
    return <div role="status" class="mmc-tip" data-turned={turned} style={{ left }}>
        <span>{weekday(date)}</span>
        <span><i data-line="current" /><Counted phrase={tn('clicks.hits', clicks)} count={n(clicks)} /></span>
        <span><i data-line="earlier" />{before === null ? t('clicks.on.none', '–')
            : <Counted phrase={t('clicks.on', n(before), day(prior))} count={n(before)} />}</span>
        {name && <span>{t('clicks.live.now', name)}</span>}
    </div>;
}

/** The versions that were live, along the axis of the days. */
function LiveStrip({ days }: { days: Report['days'] }) {
    const words = useFormat();
    const runs = useMemo(() => runsOf(days), [days]);
    return <div class="mmc-live" role="img" aria-label={liveLine(runs, words)}>
        {runs.map(run => <span key={run.from} title={runTitle(run, words)} data-kind={kindOf(run.version)}
            style={{ left: run.start * 100 + '%', width: 'calc(' + run.share * 100 + '% - 2px)' }} />)}
    </div>;
}

const kindOf = ({ campaign, number }: { campaign: boolean; number: number | null }) =>
    campaign ? 'campaign' : number === null ? undefined : 'regular';

export function Plot({ report }: { report: Report }) {
    const words = useFormat();
    const { t, n, day } = words;
    const { days, from, to, total, previous, range } = report;
    const [chosen, choose] = useState<number | null>(null);
    const { x, y, ticks, current, earlier } = useMemo(() => placed(report), [report]);
    const labels = useMemo(() => labelled(days.length), [days]);
    const key = useMemo(() => liveKey(runsOf(days), words), [days, words]);
    const read = (index: number) => choose(Math.max(0, Math.min(days.length - 1, index)));
    const shown = chosen === null ? undefined : days[chosen];
    const left = x(chosen ?? 0) + '%';
    const compared = previous !== null;
    const single = days.length === 1;
    return <>
        <div class="mmc-legend">
            <span><i data-line="current" />{single ? t('clicks.legend.day', day(to), n(total))
                : t('clicks.legend', day(from), day(to), n(total))}</span>
            <span><i data-line="earlier" />{compared ? t('clicks.previous', n(range), n(previous)) : t('clicks.noPrior')}</span>
        </div>
        <div class="mmc-chart">
            <div class="mmc-counts" aria-hidden="true">
                {ticks.map(count => <span key={count} style={{ top: y(count) + '%' }}>{n(count)}</span>)}
            </div>
            <div class="mmc-plot" role="img" tabIndex={0} aria-label={single ? t('clicks.plot.day', day(to), n(total))
                : t('clicks.plot', day(from), day(to), n(total))}
                onMouseMove={event => {
                    const { left: start, width } = event.currentTarget.getBoundingClientRect();
                    read(Math.round((event.clientX - start) / Math.max(1, width) * (days.length - 1)));
                }}
                onMouseLeave={() => choose(null)} onBlur={() => choose(null)}
                onKeyDown={event => {
                    if (event.key === 'Escape') choose(null);
                    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                    event.preventDefault();
                    read(event.key === 'ArrowLeft' ? (chosen ?? days.length) - 1 : (chosen ?? -1) + 1);
                }}>
                {ticks.slice(1).map(count => <span key={count} class="mmc-gridline" style={{ top: y(count) + '%' }} />)}
                {single ? <i class="mmc-dot" style={{ left: '50%', top: y(total) + '%' }} />
                    : <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                        <path data-area d={current + ' L100 100 L0 100 Z'} />
                        {compared && <path data-line="earlier" d={earlier} vector-effect="non-scaling-stroke" />}
                        <path data-line="current" d={current} vector-effect="non-scaling-stroke" />
                    </svg>}
                {shown && <>
                    <span class="mmc-cursor" style={{ left }} />
                    {shown.before !== null && <i class="mmc-dot" data-line="earlier" style={{ left, top: y(shown.before) + '%' }} />}
                    <i class="mmc-dot" style={{ left, top: y(shown.clicks) + '%' }} />
                    <DayTip day={shown} left={left} turned={x(chosen ?? 0) > 60} />
                </>}
            </div>
            <div class="mmc-dates" aria-hidden="true">
                {labels.map(index => <span key={index} style={{ left: x(index) + '%' }}>{day(days[index]?.day ?? to)}</span>)}
            </div>
            <span class="mmc-live-name" aria-hidden="true">{t('clicks.live')}</span>
            <LiveStrip days={days} />
        </div>
        <div class="mmc-key">{key.map(({ campaign, text }) => <span key={text}>
            <i data-kind={campaign ? 'campaign' : 'regular'} />{text}</span>)}</div>
    </>;
}
