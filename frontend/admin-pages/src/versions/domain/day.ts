/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** What the note under a day says its picture rests on. */
export type DayNote = 'pastDay' | 'beforeFirst' | 'tooOld' | 'futureCampaign' | 'futureDay';

/** What was or will be live in one part of a day; no version either was never published or is no longer kept. */
export interface DaySpan {
    readonly version: { readonly kind: 'regular' | 'campaign' } | null;
    readonly kept: boolean;
}

export function dayNote(day: string, today: string, spans: readonly DaySpan[]): DayNote {
    if (day < today) {
        if (spans.some(span => span.version)) return 'pastDay';
        return spans.some(span => !span.kept) ? 'tooOld' : 'beforeFirst';
    }

    return spans.some(span => span.version?.kind === 'campaign') ? 'futureCampaign' : 'futureDay';
}
