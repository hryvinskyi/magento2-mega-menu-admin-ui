/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Card, Icon } from '@hryvinskyi/admin-ui';
import { useState } from 'preact/hooks';
import { DailyTable } from './DailyTable.tsx';
import type { Report } from './domain/report.ts';
import { useFormat } from './format.ts';
import { Plot } from './Plot.tsx';

const MODES = [
    { name: 'chart', icon: 'show_chart', View: Plot },
    { name: 'table', icon: 'table_rows', View: DailyTable },
] as const;

/** The clicks of each day, drawn or as a table. */
export function Trend({ report }: { report: Report }) {
    const { t, weekday } = useFormat();
    const [mode, show] = useState<typeof MODES[number]>(MODES[0]);
    const { range, device, from, to } = report;
    const subtitle = from === to ? t('clicks.trend.day.' + device, weekday(to))
        : t('clicks.trend.' + device, weekday(from), weekday(to));
    return <Card icon="show_chart" title={t('clicks.trend')} subtitle={subtitle} flush
        aside={<div class="mmc-group mmc-group--small" role="group" aria-label={t('clicks.mode')}>
            {MODES.map(option => <button key={option.name} type="button" aria-pressed={option === mode}
                onClick={() => show(option)}><Icon name={option.icon} size={16} />{t('clicks.' + option.name)}</button>)}
        </div>}>
        <mode.View key={range + device} report={report} />
    </Card>;
}
