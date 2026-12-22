/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { unsaved, type DraftOnScreen, type SaveStandingKind } from './editor-state.ts';

/**
 * What comes next on the way to a draft the shop has and has compared with what is live, which is what may be
 * published: it is one already; it has to be saved; a save or a comparison is on its way; its comparison failed; or
 * the save was refused, and the person has to act first.
 */
export type Step = 'ready' | 'save' | 'wait' | 'uncompared' | 'refused';

/** What a save ended in that sending the same draft again would not change. */
const REFUSED: ReadonlySet<SaveStandingKind> = new Set(['refusedTree', 'refusedDesign', 'refusedPlacement', 'failed']);

export function towardsStored(draft: DraftOnScreen): Step {
    const { standing, comparison } = draft;
    if (standing.kind === 'sending') {
        return 'wait';
    }
    if (standing.kind === 'stale') {
        return 'refused';
    }
    if (unsaved(draft)) {
        return REFUSED.has(standing.kind) ? 'refused' : 'save';
    }
    if (comparison !== undefined) {
        return comparison.status === 'reading' ? 'wait' : 'uncompared';
    }

    return 'ready';
}
