/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Card, Icon } from '@hryvinskyi/admin-ui';
import { useMemo } from 'preact/hooks';
import { figures } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { FramedMenu } from '../shared/FramedMenu.tsx';
import type { DrawnMap } from './document.ts';
import { leadOf, menuFigures } from './domain/menu-figures.ts';
import type { Report } from './domain/report.ts';
import { useFormat } from './format.ts';
import { sentences } from './wording/words.ts';

/** The screen the menu is drawn on, in pixels: wide enough for a bar in every theme, and as high as its submenu needs. */
const WIDTH = 1216;
const HEIGHTS: Readonly<Record<DrawnMap['items'][number]['kind'], number>> = { dropdown: 400, panel: 540, tabs: 540 };

interface Item {
    readonly top: string;
    readonly title: string;
}
interface Props {
    readonly report: Report;
    /** Null when no store view of the slice shows the menu as it was written. */
    readonly map: DrawnMap | null;
    /** The items of the bar that open. */
    readonly items: readonly Item[];
    readonly open: Item | null;
    readonly pick: (item: string) => void;
    readonly reload: () => void;
}

/** The shop's own menu with the clicks on each of its links, one submenu open. */
export function MenuMap({ report: { links, device }, map, items, open, pick, reload }: Props) {
    const { t, tn, n } = useFormat();
    const item = open?.top ?? null;
    const shown = useMemo(() => figures(item, menuFigures(links).map(({ top, link, clicks, share }) =>
        ({ top, link, text: n(clicks), share }))), [item, links, n]);
    const lead = open && leadOf(links, open.top);
    const kind = map?.items.find(({ key }) => key === item)?.kind ?? 'dropdown';
    const help = () => {
        if (device === 'phone') return t('clicks.drawer');
        return items.length > 1 ? t('clicks.mapHelp') : '';
    };
    const foot = () => {
        if (!map) return t('clicks.noMap');
        if (!map.address) return t('clicks.frame.none');
        return sentences(lead && open ? tn('clicks.lead', lead.clicks, lead.title || lead.link, open.title) : '', help());
    };
    return <Card icon="ads_click" title={t('clicks.map')} subtitle={map?.address ? t('clicks.mapNote.' + device) : undefined} flush
        aside={map?.address && open && <div class="hui-select hui-select--auto">
            <select class="hui-select__control" aria-label={t('clicks.item')} value={open.top}
                onChange={event => pick(event.currentTarget.value)}>
                {items.map(({ top, title }) => <option key={top} value={top}>{title}</option>)}
            </select><Icon name="expand_more" class="hui-select__chevron" size={20} /></div>}>
        {map?.address && <FramedMenu key={map.address} src={map.address} width={WIDTH} height={HEIGHTS[kind]} tell={shown}
            picked={pick} reload={reload} words={{
                title: t('clicks.frame'), busy: t('clicks.frame.busy'), failed: t('clicks.frame.failed'),
                retry: t('clicks.frame.retry'),
            }} />}
        <div class="mmc-foot">{foot()}</div>
    </Card>;
}
