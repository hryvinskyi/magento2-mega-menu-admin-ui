/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useCallback, useMemo, useState } from 'preact/hooks';
import type { DrawnMap } from './document.ts';
import type { Report } from './domain/report.ts';

/**
 * The item of the bar a person picked, and the one that is open on the menu. They differ for an item nothing opens
 * under: it is picked, and what was open stays open. Until one is picked, the most used item that opens is both.
 */
export function useChosenItem(ranking: Report['ranking'], map: DrawnMap | null) {
    const opening = useMemo(() => new Set(map?.items.map(({ key }) => key)), [map]);
    const [chosen, choose] = useState({ item: '', open: '' });
    const pick = useCallback((item: string) =>
        choose(({ open }) => ({ item, open: opening.has(item) ? item : open })), [opening]);
    const items = ranking.filter(({ top }) => opening.has(top));
    const open = items.find(({ top }) => top === chosen.open) ?? items[0] ?? null;
    const picked = ranking.find(({ top }) => top === chosen.item) ?? open ?? ranking[0] ?? null;
    return { items, open, picked: picked?.top ?? '', pick };
}
