/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useState } from 'preact/hooks';
import { Icon, usePage } from '@hryvinskyi/admin-ui';
import type { Shop } from './document.ts';
import { useScale } from '../shared/measures.ts';

const WIDTH = 1120;

/** The header a theme draws from the catalogue by itself, over the shop's home page: its categories in a bar, each opening its subcategories. */
export function DrawnHeader({ shop, height }: { shop: Shop; height: number }) {
    const { t } = usePage().translator;
    const { box, scale } = useScale(WIDTH);
    const { title, heading, summary } = shop.home;
    const [open, show] = useState(shop.categories.findIndex(category => category.children.length > 0));
    return <div class="mmo-drawn" ref={box} style={{ height: Math.round(height * scale) + 'px' }}>
        <div class="mmo-store" style={{ zoom: scale, height: height + 'px' }}
            onKeyDown={event => { if (event.key === 'Escape') show(-1); }}>
            <div class="mmo-store__strip">{shop.welcome}</div>
            <div class="mmo-store__head" aria-hidden="true">
                <span><span>{shop.name + ' · ' + shop.currency}<Icon name="expand_more" size={18} /></span>
                    <span><Icon name="search" size={20} />{t('overview.drawn.search')}</span></span>
                <strong>{shop.brand}</strong>
                <span><span>{t('overview.drawn.signIn')}</span><span>{t('overview.drawn.bag')}</span></span>
            </div>
            <div class="mmo-store__bar" onMouseLeave={() => show(-1)}>
                {shop.categories.length === 0 && <span>{t('overview.empty')}</span>}
                {shop.categories.map(({ name, children }, index) => <div key={index} onMouseEnter={() => show(index)}>
                    {children.length === 0 ? <span class="mmo-store__item">{name}</span>
                        : <button type="button" class="mmo-store__item" aria-expanded={index === open}
                            onClick={() => show(index === open ? -1 : index)}>
                            <span>{name}</span><Icon name={index === open ? 'expand_less' : 'expand_more'} size={18} />
                        </button>}
                    {index === open && children.length > 0 && <ul>
                        {children.map((title, place) => <li key={place}>{title}</li>)}
                    </ul>}
                </div>)}
            </div>
            <div class="mmo-store__page" aria-hidden="true"><span /><div>
                {title ? <small>{title}</small> : <i />}
                {heading ? <strong>{heading}</strong> : <i />}
                {summary ? <p>{summary}</p> : <><i /><i /></>}
                <u>{t('overview.drawn.more')}</u>
            </div></div>
        </div>
    </div>;
}
