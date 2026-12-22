/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Card, Icon, usePage } from '@hryvinskyi/admin-ui';
import type { Facts } from './document.ts';
import { useRuler } from '../shared/measures.ts';
import { deskRows, type Target } from './wording/desk.ts';

/** What waits for the shop: what a visitor meets first, what is only waiting for an answer last. */
export function Desk({ facts, address }: { facts: Facts; address: (target: Target) => string | null }) {
    const { translator } = usePage();
    const { t } = translator;
    const ruler = useRuler(facts.fonts);
    const measuring = !ruler && facts.bars.length > 0;
    const rows = deskRows(facts, ruler, translator);
    const title = rows.some(row => row.icon === 'warning') ? 'overview.needs' : 'overview.desk';
    return <div data-mm-todo="" aria-busy={measuring}><Card icon="checklist" flush title={t(title)}
        subtitle={t(rows.length || measuring ? 'overview.details' : 'overview.waiting')}>
        {rows.map(row => {
            const href = address(row.target);
            return <div key={row.title} class="mmo-row">
                <Icon name={row.icon} size={20} filled class={'mmo-' + row.icon} />
                <span><strong>{row.title}</strong><span>{row.detail}</span></span>
                {href && <a class="hui-button hui-button--tertiary hui-button--anchor" href={href}>{row.action}</a>}
            </div>;
        })}
        {!rows.length && !measuring && <div class="mmo-calm">
            <span><Icon name="check_circle" filled size={22} /></span><span>{t('overview.calm')}</span>
        </div>}
    </Card></div>;
}
