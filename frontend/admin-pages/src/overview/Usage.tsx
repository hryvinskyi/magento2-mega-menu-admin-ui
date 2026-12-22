/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { ComponentChildren } from 'preact';
import { Icon, localeTag, useKit, usePage } from '@hryvinskyi/admin-ui';
import type { Clicks } from './document.ts';
import { shares } from './domain/usage.ts';

interface FigureProps {
    readonly label: string;
    readonly value: string;
    readonly delta?: ComponentChildren;
    readonly meter?: { readonly part: number; readonly label: string };
    readonly note: string;
    readonly href: string;
}

function Figure({ label, value, delta, meter, note, href }: FigureProps) {
    return <a class="hui-card mmo-kpi" href={href}>
        <span>{label}</span>
        <span class="mmo-kpi__value"><strong>{value}</strong>{delta}</span>
        {meter && <span role="img" aria-label={meter.label} class="mmo-meter"><span style={{ width: meter.part * 100 + '%' }} /></span>}
        <small>{note}</small>
    </a>;
}

/** Three figures of the last thirty days, each leading to the clicks behind it. */
export function Usage({ clicks, href }: { clicks: Clicks | null; href: string }) {
    const { t, tn, n } = usePage().translator;
    const { locale } = useKit();
    if (!clicks) {
        return <a class="hui-card mmo-kpi" href={href}><span>{t('overview.clicks')}</span><small>{t('overview.off')}</small></a>;
    }
    const { total, hits, top: title } = clicks;
    const { phones, delta, top } = shares(clicks);
    const percent = (value: number, digits = 1) => new Intl.NumberFormat(localeTag(locale), {
        style: 'percent', maximumFractionDigits: digits, minimumFractionDigits: digits,
    }).format(value);
    const change = delta === null ? null : <span class={delta < 0 ? 'mmo-down' : 'mmo-up'}>
        {delta !== 0 && <Icon size={16} name={delta < 0 ? 'arrow_downward' : 'arrow_upward'} />}
        {(delta > 0 ? '+' : '') + percent(delta)}
    </span>;
    const compared = delta === null ? 'overview.noComparison' : 'overview.compare';
    return <div class="mmo-kpis" data-mm-kpis="">
        <Figure href={href} label={t('overview.clicks')} value={n(total)} delta={change}
            note={t(total ? compared : 'overview.noClicks')} />
        <Figure href={href} label={t('overview.most')} value={title ?? '–'}
            note={title === null ? t('overview.noMost') : tn('overview.hits', hits, percent(top, 0))} />
        <Figure href={href} label={t('overview.phones')} value={total ? percent(phones) : '–'}
            {...(total ? { meter: { part: phones, label: t('overview.meter', percent(phones)) } } : {})}
            note={total ? tn('overview.phoneHits', total, n(clicks.phones)) : t('overview.noPhones')} />
    </div>;
}
