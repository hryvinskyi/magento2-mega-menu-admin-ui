/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { estimated, measured, type Bar, type Ruler } from '../../shared/domain/fit.ts';

/** The part of the menu an item of the bar stands for; null when no known bar holds the item. */
export const partOf = (bars: readonly Bar[], item: string) =>
    bars.flatMap(({ entries }) => entries).find(({ key }) => key === item)?.id ?? null;

/** The store view whose bar lacks the most room, and whether that was estimated. */
export interface Short {
    readonly view: number;
    readonly estimated: boolean;
}

/** Looked for among the bars that hold the item; null when every one of them fits. */
export function shortOfRoom(bars: readonly Bar[], item: string, ruler: Ruler): Short | null {
    const short = bars.filter(({ entries }) => entries.some(({ key }) => key === item))
        .map(bar => ({ bar, ...measured(bar, ruler.width) }))
        .filter(({ wraps }) => wraps).sort((a, b) => (b.width - b.bar.room) - (a.width - a.bar.room));
    return short[0] ? { view: short[0].bar.view, estimated: estimated(short[0].bar, ruler) } : null;
}
