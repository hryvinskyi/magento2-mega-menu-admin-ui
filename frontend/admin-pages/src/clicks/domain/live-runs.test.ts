/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { regular, spring } from '../fixtures.ts';
import { runsOf } from './live-runs.ts';

const day = (number: number, live: typeof regular | typeof spring) => ({ day: '2026-03-0' + number, live });

it('days in a row with the same version are one run, and a version that comes back is a new one', () => {
    const runs = runsOf([day(1, regular), day(2, spring), day(3, spring), day(4, regular)]);
    assert.deepEqual(runs.map(run => [run.version.id, run.from, run.to, run.start, run.share]), [
        [5, '2026-03-01', '2026-03-01', 0, 0.25], [3, '2026-03-02', '2026-03-03', 0.25, 0.5],
        [5, '2026-03-04', '2026-03-04', 0.75, 0.25],
    ]);
});
