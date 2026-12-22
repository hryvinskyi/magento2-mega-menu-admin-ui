/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

const ROUND = [1, 2, 2.5, 5];
const MOST_STEPS = 5;

/** The step between two lines of the axis: 10, 20, 25, 50, 100 and so on, the first that needs five or fewer. */
function stepFor(peak: number) {
    for (let unit = 10; ; unit *= 10) {
        const step = ROUND.map(size => size * unit).find(size => peak / size <= MOST_STEPS);
        if (step !== undefined) return step;
    }
}

/** The values the axis names, from nothing to the first round one that is not below the highest number. */
export function axis(peak: number) {
    const step = stepFor(peak);
    const steps = Math.max(1, Math.ceil(peak / step));
    return { top: steps * step, ticks: Array.from({ length: steps + 1 }, (_, index) => index * step) };
}

const STRIDES: readonly [upTo: number, stride: number][] = [[7, 1], [30, 5]];
const LONGEST_STRIDE = 7;

/** Which of a number of days have their name under the chart. */
export function labelled(length: number) {
    const stride = STRIDES.find(([upTo]) => length <= upTo)?.[1] ?? LONGEST_STRIDE;
    return Array.from({ length: Math.ceil(length / stride) }, (_, index) => index * stride);
}
