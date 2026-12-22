/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useEffect, useState } from 'preact/hooks';
import type { DraftOnScreen, SaveStanding } from '../application/editor-state.ts';
import { towardsStored } from '../application/stored-first.ts';

export interface StoredFirst {
    /** Does it once the shop has the draft on the screen, which is saved first when it does not. */
    readonly run: () => void;
    /** Whether it was asked for and waits for the shop to have the draft. */
    readonly waiting: boolean;
    /** Whether the last asking ended at a save that did not go through. */
    readonly blocked: boolean;
    readonly dismissBlocked: () => void;
}

/**
 * Binds something that is done to the stored draft — publishing it, asking for that — to a screen that may hold a
 * change the shop has not got.
 */
export function useStoredFirst(draft: DraftOnScreen | null, ways: {
    readonly save: (() => void) | null;
    /** Compares the stored draft with what is live once more. */
    readonly compare: () => void;
    readonly act: () => void;
}): StoredFirst {
    const { save, compare, act } = ways;
    const [wanted, want] = useState(false);
    const [stoppedAt, stopAt] = useState<SaveStanding | null>(null);
    const step = draft && towardsStored(draft);
    useEffect(() => {
        if (!wanted || draft === null || step === 'wait') {
            return;
        }
        if (step === 'save') {
            save?.();
            return;
        }
        want(false);
        if (step === 'ready') {
            act();
        }
        if (step === 'refused') {
            stopAt(draft.standing);
        }
    }, [wanted, draft, step, save, act]);

    return {
        run(): void {
            stopAt(null);
            // Pressed again after a refusal, which the person may have mended, or after a comparison that failed.
            if (step === 'refused' && draft?.standing.kind !== 'stale') {
                save?.();
            }
            if (step === 'uncompared') {
                compare();
            }
            want(true);
        },
        waiting: wanted,
        blocked: stoppedAt !== null && draft?.standing === stoppedAt,
        dismissBlocked: () => stopAt(null),
    };
}
