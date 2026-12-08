/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the preview region to the draft on the screen: which store view it is drawn for, when the frame is drawn
 * again, and what the loaded page turned out to be.
 *
 * The frame shows the saved draft, so it is drawn again after a save the server accepted — the revision the draft
 * advances to — once that revision has been left alone for a moment, which makes a burst of saves one reload. A frame
 * drawn again replaces the one before it, so a load still in flight is abandoned rather than queued behind it.
 *
 * What the person is told about the page belongs to the frame it was learned from: it is read against the frame's own
 * key, so a frame drawn again starts with nothing said about it, and a frame that never arrives is said not to be
 * shown here once the wait for it is over.
 *
 * Which store view is being looked at is the screen's, not this hook's: it is handed in and handed back, because the
 * drawer that adds to the menu searches the shop in the same store view.
 */
import { useEffect, useState } from 'preact/hooks';
import type { Timers } from '../application/autosave.ts';
import type { DraftOnScreen } from '../application/editor-state.ts';
import type { FramedPage, PreviewFrames } from '../application/ports.ts';
import {
    chosenPreview,
    LOAD_DEADLINE_MS,
    previewStanding,
    RELOAD_AFTER_MS,
    verdictOf,
    type FrameVerdict,
    type PreviewStanding,
    type StorePreview,
} from '../application/preview.ts';

/** What the frame's page was found to be, and the frame it was found in. */
interface Settled {
    readonly frameKey: string;
    readonly verdict: FrameVerdict;
}

export interface PreviewControls {
    /** The store view the frame is drawn for; null when the shop has no preview. */
    readonly chosen: StorePreview | null;
    /** Draws the preview for another store view. */
    choose(storeId: number): void;
    /** Changes with every drawing of the frame, so a new key is a frame drawn again. */
    readonly frameKey: string;
    readonly standing: PreviewStanding;
    readonly verdict: FrameVerdict;
    /** The frame has loaded: finds out what it shows. */
    loaded(frame: FramedPage): void;
}

export function usePreview(
    previews: readonly StorePreview[],
    draft: DraftOnScreen,
    frames: PreviewFrames,
    timers: Timers,
    picked: number | null = null,
    pick?: (storeId: number) => void
): PreviewControls {
    const [drawnFrom, setDrawnFrom] = useState(draft.revision);
    const [settled, setSettled] = useState<Settled | null>(null);
    const chosen = chosenPreview(previews, picked);
    const frameKey = chosen === null ? '' : `${chosen.storeId}:${drawnFrom}`;

    useEffect(() => {
        if (draft.revision === drawnFrom) {
            return undefined;
        }

        return timers.after(RELOAD_AFTER_MS, () => setDrawnFrom(draft.revision));
    }, [draft.revision, drawnFrom, timers]);

    useEffect(() => {
        if (frameKey === '') {
            return undefined;
        }

        return timers.after(LOAD_DEADLINE_MS, () => setSettled(
            (now) => (now?.frameKey === frameKey ? now : { frameKey, verdict: 'refused' })
        ));
    }, [frameKey, timers]);

    return {
        chosen,
        choose: (storeId: number): void => pick?.(storeId),
        frameKey,
        standing: previewStanding(draft, drawnFrom),
        verdict: settled?.frameKey === frameKey ? settled.verdict : 'loading',
        loaded: (frame: FramedPage): void => setSettled({ frameKey, verdict: verdictOf[frames.read(frame)] }),
    };
}
