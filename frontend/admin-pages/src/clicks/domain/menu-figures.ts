/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { LinkCounts } from './report.ts';

/** A bar item stands for its own link; every other link stands in its submenu. */
const inside = (links: readonly LinkCounts[], item: string) => links.filter(({ top, link }) => top === item && link !== item);

/** The clicks on each link of the menu, and how much that is of the most used link in the same submenu. */
export function menuFigures(links: readonly LinkCounts[]) {
    const most = new Map<string, number>();
    for (const { top, link, clicks } of links) {
        if (link !== top) most.set(top, Math.max(clicks, most.get(top) ?? 0));
    }
    return links.map(({ top, link, clicks }) => ({
        top, link, clicks, share: link === top ? null : clicks / Math.max(1, most.get(top) ?? 0),
    }));
}

/** The most used link of a submenu; null while none of them was clicked. */
export const leadOf = (links: readonly LinkCounts[], item: string) => inside(links, item).reduce<LinkCounts | null>(
    (best, one) => (one.clicks > (best?.clicks ?? 0) ? one : best), null);
