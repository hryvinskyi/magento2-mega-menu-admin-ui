/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The browser's own time, for the waiting the autosave does and the moment it reads when a save lands. The only
 * place of the editor that asks the browser what time it is.
 */
import type { Clock, Timers } from '../application/autosave.ts';

/** The waits of a window: `after` answers how to give the wait up. */
export const browserTimers = (window: Window): Timers => Object.freeze({
    after: (ms: number, run: () => void): (() => void) => {
        const wait = window.setTimeout(run, ms);

        return (): void => window.clearTimeout(wait);
    },
});

/** The clock of a window. */
export const browserClock = (now: () => number): Clock => Object.freeze({ now });
