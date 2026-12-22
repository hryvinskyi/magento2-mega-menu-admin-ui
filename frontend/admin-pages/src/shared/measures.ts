/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { DrawnType } from './adapters/canvas-measure.ts';
import { fontRuler } from './adapters/font-widths.ts';
import type { Ruler } from './domain/fit.ts';

/** How much a drawing of the given width shrinks to fill the element it stands in. */
export function useScale(width: number) {
    const box = useRef<HTMLDivElement>(null);
    const [scale, resize] = useState(1);
    useLayoutEffect(() => {
        const element = box.current;
        if (!element) return;
        const measure = () => resize(element.clientWidth / width);
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        measure();
        return () => observer.disconnect();
    }, [width]);
    return { box, scale };
}

/** What measures the bars in the themes' fonts; null until every font is here or known not to come. */
export function useRuler(fonts: readonly DrawnType[]): Ruler | null {
    const [ruler, ready] = useState<Ruler | null>(null);
    useEffect(() => {
        const leaving = new AbortController();
        fontRuler(fonts, leaving.signal).then(ready, () => undefined);
        return () => leaving.abort();
    }, [fonts]);
    return ruler;
}
