/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Day, Version } from './report.ts';

/** Days in a row on which one version was live, with their place in the slice as parts of the whole. */
export interface Run {
    readonly version: Version;
    readonly from: string;
    readonly to: string;
    readonly start: number;
    readonly share: number;
}

export function runsOf(days: readonly Pick<Day, 'day' | 'live'>[]): readonly Run[] {
    const runs: Run[] = [];
    days.forEach(({ day, live }, index) => {
        const open = runs.at(-1);
        const inRow = open !== undefined && open.version.id === live?.id && days[index - 1]?.live?.id === live.id;
        if (inRow) runs[runs.length - 1] = { ...open, to: day, share: open.share + 1 / days.length };
        else if (live) runs.push({ version: live, from: day, to: day, start: index / days.length, share: 1 / days.length });
    });
    return runs;
}
