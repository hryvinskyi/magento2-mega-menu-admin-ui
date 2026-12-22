/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useRef } from 'preact/hooks';
import { Card, SelectInput, usePage } from '@hryvinskyi/admin-ui';
import { mode } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { FramedMenu } from '../shared/FramedMenu.tsx';
import type { Facts, View } from './document.ts';
import { DrawnHeader } from './DrawnHeader.tsx';
import { footLine, nowLine } from './wording/now.ts';

/** More store views than this do not fit a row of tabs beside the card's title. */
const TABS = 6;

/** The menu opens under the pointer, as it does for a visitor. */
const AS_A_VISITOR = mode('try');

interface PickerProps {
    readonly views: readonly View[];
    readonly current: number;
    readonly pick: (id: number) => void;
}

function StorePicker({ views, current, pick }: PickerProps) {
    const { t } = usePage().translator;
    const list = useRef<HTMLDivElement>(null);
    const label = t('overview.store');
    if (views.length < 2) return null;
    if (views.length > TABS) {
        return <SelectInput label={label} value={String(current)} onChange={value => pick(Number(value))}
            options={views.map(view => ({ value: String(view.id), label: view.name }))} />;
    }
    const move = (index: number) => {
        const place = (index + views.length) % views.length;
        const next = views[place];
        if (!next) return;
        pick(next.id);
        list.current?.querySelectorAll('button')[place]?.focus();
    };
    return <div class="mmo-tabs" role="tablist" aria-label={label} ref={list}>
        {views.map((view, index) => <button key={view.id} type="button" role="tab" data-mm-view={view.id}
            aria-selected={view.id === current} aria-controls="mmo-now" tabIndex={view.id === current ? 0 : -1}
            onClick={() => pick(view.id)} onKeyDown={event => {
                const target = new Map([['ArrowRight', index + 1], ['ArrowLeft', index - 1], ['Home', 0],
                    ['End', views.length - 1]]).get(event.key);
                if (target === undefined) return;
                event.preventDefault();
                move(target);
            }}>{view.name}</button>)}
    </div>;
}

/** What a visitor of one store view gets: its live menu, or the header its theme draws. */
export function Now({ facts, view, pick }: { facts: Facts; view: View; pick: (id: number) => void }) {
    const { translator } = usePage();
    const { t } = translator;
    const { menu, now, theme } = view;
    const shop = facts.shops.find(one => one.id === view.id);
    const live = menu && now;
    return <div data-mm-now=""><Card icon="storefront" title={t('overview.now')} flush
        subtitle={live ? nowLine(menu, now, facts.menu?.id ?? null, translator) : t('overview.noHeader')}
        aside={<StorePicker views={facts.views} current={view.id} pick={pick} />}>
        <div id="mmo-now" role={facts.views.length > 1 ? 'tabpanel' : undefined} aria-label={view.name}>
            {live && now.preview && <FramedMenu key={now.preview} src={now.preview} width={1120} height={470}
                tell={AS_A_VISITOR} reload={() => window.location.reload()} words={{
                    title: t('overview.preview'), busy: t('overview.previewBusy'),
                    failed: t('overview.unavailable'), retry: t('overview.retry'),
                }} />}
            {live && !now.preview && <div class="mmo-empty">{t('overview.unavailable')}</div>}
            {!live && shop && <DrawnHeader key={view.id} shop={shop} height={470} />}
            <div class="mmo-caption">
                <span>{live ? footLine(now, translator) : ''}</span>
                <span>{theme ? t('overview.theme', theme) : t('overview.noTheme')}</span>
            </div>
        </div>
    </Card></div>;
}
