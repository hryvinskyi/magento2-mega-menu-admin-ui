/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** Says what a suggestion does for the room in a bar, and that the figures are an estimate where they are one. */
import type { Translator } from '@hryvinskyi/admin-ui';
import type { BarRoom } from './domain/bar-room.ts';
import type { Item } from './domain/review.ts';

type Said = Pick<Item, 'action' | 'current' | 'proposed' | 'reason' | 'note' | 'letters' | 'longest'>;

export function inWords(item: Said, { viewport, room, width, after, estimated }: BarRoom, view: string, { t, n }: Pick<Translator, 't' | 'n'>) {
    const told = (figures: string) => (estimated ? figures + ' ' + t('bar.estimated') : figures);
    if (item.action === 'move') {
        return {
            reason: item.reason + ' ' + told(t('suggest.barMove', view, n(width - room), viewport, item.current)),
            note: t('suggest.barAfter', view, n(after), n(room)),
        };
    }
    if (!item.letters) return { reason: item.reason, note: item.note };
    const title = [item.letters, view, n(Math.abs(room - width)), viewport, item.proposed] as const;
    const reason = width > room ? t(item.longest ? 'suggest.lacksLongest' : 'suggest.lacks', ...title)
        : t(item.longest ? 'suggest.spareLongest' : 'suggest.spare', ...title, n(room - after));
    return { reason: told(reason), note: item.note };
}
