/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Now } from '../document.ts';
import { numberWord, opening, sentences, some, type Words } from './words.ts';

type Follow = Now['follow'];

/** What is live in one store view: its version, or the campaign with its end; another menu goes by its own name. */
export function nowLine(menu: { id: number; name: string }, now: Now, focus: number | null, words: Words) {
    const { t } = words;
    const live = () => {
        if (now.kind === 'campaign') {
            return now.until ? t('overview.now.campaign', now.name, now.until.day, now.until.time)
                : t('overview.now.open', now.name);
        }
        const since = now.since;
        if (menu.id !== focus) return since ? t('overview.now.other', menu.name, since.date) : t('overview.now.open', menu.name);
        return since ? t('overview.now.regular', now.number ?? '', since.day) : t('overview.now.version', now.number ?? '');
    };
    return sentences(live(), now.preview ? t('overview.now.hover') : '');
}

function followLine({ bar, names, under, products }: Follow, items: number, words: Words) {
    const { t, tn, list } = words;
    if (bar > 0) {
        return bar >= items ? tn('overview.follow.all', items, numberWord(items, words))
            : tn('overview.follow.some', bar, numberWord(items, words), opening(numberWord(bar, words)));
    }
    const said = [names && 'names', under.length > 0 && 'under', products && 'products'].filter(part => part !== false);
    const key = said.map((part, index) => (index ? opening(part) : part)).join('');
    if (!key) return '';
    return under.length ? t('overview.follow.' + key, list(some(under, words))) : t('overview.follow.' + key);
}

/** What stands under the preview: how much the menu holds, and what of it the catalogue writes. */
export function footLine(now: Pick<Now, 'items' | 'links' | 'follow'>, words: Words) {
    const { t, tn } = words;
    return sentences(
        t('overview.foot.count', tn('overview.foot.items', now.items), tn('overview.foot.links', now.links)),
        followLine(now.follow, now.items, words),
    );
}
