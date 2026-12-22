/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Icon, linkTo, usePage, withParam } from '@hryvinskyi/admin-ui';
import type { Shop } from './document.ts';
import { DrawnHeader } from './DrawnHeader.tsx';
import { introLine, keptLine, sameItemsLine } from './wording/first-visit.ts';

/** What a shop without a menu sees: the menu it already has, and what the module would make of it. */
export function Welcome({ shop, kept, allowed }: { shop: Shop; kept: number; allowed: boolean }) {
    const { translator, link } = usePage();
    const { t } = translator;
    const menus = linkTo('hryvinskyi_mega_menu/menus/index');
    const start = link(withParam(menus, 'create', '1'));
    const other = link(menus);
    const points = [['sync', t('overview.syncNote')], ['history', keptLine(kept, translator)], ['bolt', t('overview.boltNote')]] as const;
    return <section class="hui-card mmo-first" data-mm-first="">
        <div class="mmo-intro">
            <small>{t('overview.new')}</small>
            <h2>{t('overview.first')}</h2>
            <p>{introLine(shop, translator)}</p>
            {allowed && <div class="hui-actions">
                {start && <a class="hui-button hui-button--primary hui-button--anchor" href={start}>
                    {t('overview.start')}<Icon name="arrow_forward" size={18} />
                </a>}
                {other && <a class="hui-button hui-button--secondary hui-button--anchor" href={other}>
                    {t('overview.other')}
                </a>}
            </div>}
            <div class="mmo-points">{points.map(([icon, note]) => <div key={icon}>
                <Icon name={icon} size={20} /><span><strong>{t('overview.' + icon)}</strong>{' '}{note}</span>
            </div>)}</div>
        </div>
        <div class="mmo-today">
            <strong>{t('overview.catalogue', shop.name)}</strong>
            <DrawnHeader shop={shop} height={460} />
            <span>{sameItemsLine(shop, translator)}</span>
        </div>
    </section>;
}
