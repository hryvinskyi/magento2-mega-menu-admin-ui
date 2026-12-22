/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Logger } from '@hryvinskyi/admin-ui';
import { useEffect, useState } from 'preact/hooks';
import type { fontRuler } from '../shared/adapters/font-widths.ts';
import { aboutBar, roomFor, type BarRoom } from './domain/bar-room.ts';
import type { Item, Review, Scope } from './domain/review.ts';
import type { Client } from './requests.ts';

export type LoadRuler = typeof fontRuler;
type Room = (item: Item) => BarRoom | null;

/**
 * What each suggestion does for the room in a bar; nothing until the bars of the draft are read and measured.
 *
 * The server writes a menu whole to describe its bars, so they are asked for only when a suggestion is about one, and
 * again only when the draft is another.
 */
export function useBars(scope: Scope | null, review: Review | null, client: Client, load: LoadRuler, logger: Logger): Room {
    const [read, keep] = useState<{ of: string; room: Room } | null>(null);
    const draft = scope && review?.items.some(aboutBar)
        ? [scope.menu, scope.store, review.revision, review.baseKey].join() : null;
    useEffect(() => {
        if (!scope || draft === null) return undefined;
        const leaving = new AbortController();
        client.bars(scope.menu, leaving.signal).then(async ({ bars, fonts }) => {
            const ruler = await load(fonts, leaving.signal);
            if (!leaving.signal.aborted) keep({ of: draft, room: item => roomFor(item, scope.store, bars, ruler) });
        }).catch((reason: unknown) => {
            if (!leaving.signal.aborted) logger.error('The bars of the draft could not be measured.', reason);
        });
        return () => leaving.abort();
    }, [draft, scope, client, load, logger]);
    return read && read.of === draft ? read.room : () => null;
}
