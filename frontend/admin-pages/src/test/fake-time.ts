/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Time a test moves by hand: the waits the editor's autosave starts, and the clock it reads when a save landed. A
 * test runs the waits that are due instead of sleeping, so a debounce is proven without waiting for it.
 */
import type { Clock, Timers } from '../editor/application/autosave.ts';

interface Wait {
    readonly due: number;
    readonly run: () => void;
    cancelled: boolean;
}

export interface FakeTime {
    readonly timers: Timers;
    readonly clock: Clock;
    /** How many waits have been started and neither run nor cancelled. */
    waiting(): number;
    /** Moves the clock on by `ms` and runs every wait that comes due on the way, those the runs start included. */
    advance(ms: number): void;
    /** The moment the clock reads now. */
    now(): number;
}

/** Time under a test's hand, starting at `start` milliseconds since the epoch. */
export function fakeTime(start = 1_767_225_600_000): FakeTime {
    let moment = start;
    const waits: Wait[] = [];

    return {
        timers: {
            after(ms: number, run: () => void): () => void {
                const wait: Wait = { due: moment + ms, run, cancelled: false };
                waits.push(wait);

                return (): void => {
                    wait.cancelled = true;
                };
            },
        },
        clock: { now: (): number => moment },
        waiting: (): number => waits.filter((wait) => !wait.cancelled).length,
        advance(ms: number): void {
            const until = moment + ms;
            const next = (): Wait | undefined => waits
                .filter((wait) => !wait.cancelled && wait.due <= until)
                .sort((one, other) => one.due - other.due)[0];
            for (let wait = next(); wait !== undefined; wait = next()) {
                moment = Math.max(moment, wait.due);
                wait.cancelled = true;
                wait.run();
            }
            moment = until;
        },
        now: (): number => moment,
    };
}
