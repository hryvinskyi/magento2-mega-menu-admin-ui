/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Card, Icon } from '@hryvinskyi/admin-ui';
import { useState } from 'preact/hooks';
import { sorted, type Order, type Report } from './domain/report.ts';
import { useFormat } from './format.ts';
import { placeOf } from './wording/links.ts';
import { sentences } from './wording/words.ts';

const FIRST = 10;

export function LinkTable({ report, current }: { report: Report; current: boolean }) {
    const words = useFormat();
    const { t, tn, n, percent } = words;
    const { links, total, gone } = report;
    const [expanded, expand] = useState(false);
    const [{ order, reverse }, sort] = useState<{ order: Order; reverse: boolean }>({ order: 'clicks', reverse: false });
    const shown = sorted(links, order, reverse).slice(0, expanded ? links.length : FIRST);
    const longer = links.length > FIRST;
    const share = (part: number, whole: number, digits: 0 | 1) => whole ? percent(part / whole, digits) : '–';
    const heading = (key: Order) => {
        const active = order === key;
        const ascending = (key === 'title') !== reverse;
        return <th scope="col" aria-sort={active ? (ascending ? 'ascending' : 'descending') : 'none'}>
            <button type="button" onClick={() => sort({ order: key, reverse: active && !reverse })}>
                {t('clicks.sort.' + key)}
                {active && <Icon name={ascending ? 'arrow_upward' : 'arrow_downward'} size={14} />}
            </button></th>;
    };
    const count = () => expanded ? tn('clicks.showingAll', links.length) : tn('clicks.showing', links.length, n(FIRST));
    return <Card icon="table_rows" title={t('clicks.every')} flush
        subtitle={tn(current ? 'clicks.linksNote' : 'clicks.linksWritten', links.length)}>
        <div class="mmc-links"><table aria-label={t('clicks.links')}>
            <thead><tr>{heading('title')}<th scope="col">{t('clicks.where')}</th>{heading('clicks')}
                <th scope="col">{t('clicks.share')}</th>{heading('phones')}</tr></thead>
            <tbody>{shown.map(link => {
                const where = placeOf(link, words);
                return <tr key={JSON.stringify([link.top, link.link])}>
                    <td title={link.title}>{link.title}</td><td title={where}>{where}</td>
                    <td>{n(link.clicks)}</td><td>{share(link.clicks, total, 1)}</td><td>{share(link.phones, link.all, 0)}</td>
                </tr>;
            })}</tbody>
        </table></div>
        {(longer || gone > 0) && <div class="mmc-foot mmc-more">
            <span>{sentences(longer ? count() : '', gone ? tn('clicks.gone', gone) : '')}</span>
            {longer && <button type="button" class="hui-button hui-button--link" aria-expanded={expanded}
                onClick={() => expand(!expanded)}>{expanded ? t('clicks.fewer') : t('clicks.more', n(links.length))}
                <Icon name={expanded ? 'expand_less' : 'expand_more'} size={14} /></button>}
        </div>}
    </Card>;
}
