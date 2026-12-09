/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The inner width of an element the component draws, followed as the element changes size: the admin's own menu
 * being collapsed, the window being resized, a pane opening beside it.
 *
 * The width is read before the browser paints, so the first thing drawn already fits. The observer is disconnected
 * when the component goes.
 */
import type { RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

export interface MeasuredWidth<E extends HTMLElement> {
    /** Goes on the element to measure. */
    readonly ref: RefObject<E>;
    /** The element's inner width in pixels; 0 until it has been measured. */
    readonly width: number;
}

export function useMeasuredWidth<E extends HTMLElement>(): MeasuredWidth<E> {
    const ref = useRef<E | null>(null);
    const [width, setWidth] = useState(0);

    useLayoutEffect(() => {
        const element = ref.current;
        if (element === null) {
            return undefined;
        }
        const measure = (): void => setWidth(element.clientWidth);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    return { ref, width };
}
