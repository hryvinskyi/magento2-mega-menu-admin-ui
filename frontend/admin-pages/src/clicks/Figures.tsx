/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Icon } from '@hryvinskyi/admin-ui';
import type { ComponentChildren } from 'preact';
import type { Report } from './domain/report.ts';
import { useFormat } from './format.ts';
import { leastNote, openingsNote, totalNote } from './wording/figures.ts';

function Change({ delta }: { delta: number }) {
    const { change } = useFormat();
    return <span class="mmc-change" data-down={delta < 0}>
        {delta !== 0 && <Icon name={delta < 0 ? 'arrow_downward' : 'arrow_upward'} size={16} />}{change(delta)}
    </span>;
}

function Figure({ label, value, note, children }: {
    label: string;
    value: ComponentChildren;
    note: string;
    children?: ComponentChildren;
}) {
    return <section class="hui-card mmc-figure">
        <span>{label}</span><strong>{value}</strong>{children}<small>{note}</small>
    </section>;
}

export function Figures({ report }: { report: Report }) {
    const words = useFormat();
    const { t, n, percent } = words;
    const { total, delta, phones, all, openings, least, device } = report;
    const onPhones = all ? percent(phones / all) : null;
    return <div class="mmc-figures">
        <Figure label={t('clicks.total.' + device)} note={totalNote(report, words)}
            value={<>{n(total)}{delta !== null && <Change delta={delta} />}</>} />
        <Figure label={t('clicks.opens')} note={openingsNote(report, words)}
            value={openings.count === null ? '–' : n(openings.count)} />
        <Figure label={t('clicks.sharePhones')} value={onPhones ?? '–'}
            note={all ? t('clicks.shareNote', n(phones), n(all)) : t('clicks.noHits')}>
            {onPhones && <span class="mmc-meter" role="img" aria-label={t('clicks.meter', onPhones)}>
                <i style={{ width: phones / all * 100 + '%' }} /></span>}
        </Figure>
        <Figure label={t('clicks.least')} note={leastNote(report, words)} value={least && total ? least.title : '–'} />
    </div>;
}
