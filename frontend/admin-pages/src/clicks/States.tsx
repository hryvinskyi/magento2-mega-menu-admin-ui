/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Icon, linkTo, usePage } from '@hryvinskyi/admin-ui';
import type { Data } from './document.ts';
import { useFormat } from './format.ts';

interface Props {
    readonly data: Data;
    readonly settings: string | null;
}

/** Why there are no figures, and where to go about it. */
export function Blank({ data: { off, offSince, published, now }, settings }: Props) {
    const { t, longDay } = useFormat();
    const { link } = usePage();
    const nothing = () => ({
        icon: 'hourglass_empty', title: t('clicks.empty'), text: t(published ? 'clicks.empty.published' : 'clicks.empty.note'),
        href: link(linkTo('hryvinskyi_mega_menu/menus/index')), action: t('clicks.menus'),
    });
    const stopped = () => ({
        icon: 'visibility_off', title: t('clicks.off'),
        text: offSince ? t('clicks.off.since', longDay(offSince, now)) : t('clicks.off.note'),
        href: settings, action: t('clicks.openSettings'),
    });
    const { icon, title, text, href, action } = off ? stopped() : nothing();
    return <section class="hui-card mmc-blank">
        <span><Icon name={icon} size={26} /></span>
        <strong>{title}</strong>
        <p>{text}</p>
        {href && <a class="hui-button hui-button--primary hui-button--anchor" href={href}>
            {action}<Icon name="arrow_forward" size={18} /></a>}
    </section>;
}

/** The outline of the page while another menu or store view is read. */
export function Loading() {
    const { t } = useFormat();
    return <div class="mmc-loading" role="group" aria-busy="true" aria-label={t('clicks.loading')}>
        <div class="mmc-figures">{[44, 36, 40, 52].map(width => <section key={width} class="hui-card">
            <i /><i style={{ width: width + '%' }} /><i />
        </section>)}</div>
        <section class="hui-card" aria-hidden="true"><i /></section>
    </div>;
}
