/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { axis, labelled } from './axis.ts';

it('the axis takes the finest round step that needs at most five of them', () => {
    const rows: [number, number, number][] = [[0, 10, 10], [50, 10, 50], [51, 20, 60], [1042, 250, 1250],
        [10000, 2000, 10000], [10001, 2500, 12500], [260000, 100000, 300000]];
    for (const [peak, step, top] of rows) {
        const { ticks } = axis(peak);
        assert.deepEqual([peak, ticks[1], ticks.at(-1)], [peak, step, top]);
    }
});

it('a week names every day, a month every fifth and anything longer every seventh', () => {
    assert.deepEqual([7, 8, 30, 31].map(length => labelled(length)[1]), [1, 5, 5, 7]);
    assert.deepEqual(labelled(1), [0]);
});
