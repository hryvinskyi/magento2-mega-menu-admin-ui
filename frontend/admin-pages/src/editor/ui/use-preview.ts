/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { cancel, open, show, type FromThePreview } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { instructions, type WantedPreview } from '../application/live-preview.ts';
import { originOf } from '../application/preview-messages.ts';
import { useLivePreview, type LiveControls } from './use-live-preview.ts';
import { usePreviewMessages, type PreviewListening } from './use-preview-messages.ts';
import type { Timers } from '../application/autosave.ts';
import type { DraftOnScreen } from '../application/editor-state.ts';
import type { FrameFinding, FramedPage, PreviewFrames } from '../application/ports.ts';
import {
    chosenPreview,
    drawnFrom,
    firstStage,
    LOAD_DEADLINE_MS,
    previewStage,
    previewStanding,
    stageSays,
    SWAP_FADE_MS,
    type PreviewDrawing,
    type PreviewStanding,
    type StageEvent,
    type StageFrames,
    type StageSaying,
    type StorePreview,
} from '../application/preview.ts';
import type { Viewed } from '../application/view-as.ts';

/** The stage after any event: the application's transitions, as the hook's reducer. */
const reduceStage = (stage: StageFrames, event: StageEvent): StageFrames => previewStage(stage, event);

export interface PreviewControls {
    /** The store view the frame is drawn for; null when the shop has no preview. */
    readonly chosen: StorePreview | null;
    /** The address the frame draws: the visit's own when one is handed in, else the store view's; none without a preview. */
    readonly address: string | null;
    /** The frames on the stage. */
    readonly stage: StageFrames;
    readonly standing: PreviewStanding;
    readonly refusal: string | null | undefined;
    readonly says: StageSaying;
    /** The page of the drawing under `key` has loaded: finds out what it shows. */
    loaded(key: string, frame: FramedPage): void;
}

export function usePreview(
    previews: readonly StorePreview[],
    draft: DraftOnScreen,
    frames: PreviewFrames,
    timers: Timers,
    picked: number | null = null,
    viewed: Viewed | null = null,
    live?: LiveControls,
    listening?: PreviewListening | null,
    box?: RefObject<HTMLElement>
): PreviewControls {
    const chosen = chosenPreview(previews, picked);
    const storeId = chosen?.storeId ?? null;
    const waiting = live?.signing || live?.visitFailed;
    const visit = JSON.stringify([storeId, live?.visit ?? viewed?.key]);
    const loop = useLivePreview(draft, live, timers, storeId, visit);
    const { progress, token, ready, wanted } = loop.state;
    const awaitingCopy = live?.campaign && !token;
    const address = !chosen || waiting || awaitingCopy
        ? null : (loop.signed?.address ?? viewed?.address ?? chosen.address);
    const revision = live ? 0 : draft.revision;
    const key = JSON.stringify([visit, revision, loop.signed?.serial]);
    const drawing = useMemo((): PreviewDrawing | null => {
        if (!address || !originOf(address)) {
            return null;
        }
        const page = new URL(address);
        if (token) {
            page.searchParams.set('draft', token);
        }
        return { key, address: token ? page.href : address, revision };
    }, [address, key, revision, token]);
    const [stage, dispatch] = useReducer(reduceStage, drawing, firstStage);
    const [landed, setLanded] = useState<{ key: string; finding: FrameFinding } | null>(null);
    const current = stage.next ?? stage.shown?.drawing;
    const unused = useRef<HTMLElement>(null);
    const pending = useRef<string | null>(null);
    const hidden = useRef<FromThePreview<'partsHidden'> | null>(null);
    const active = !!drawing && key === current?.key && stage.asked === key;
    const tell = usePreviewMessages(listening && {
        messages: listening.messages,
        said: answer => {
            if (answer.type === 'partClicked' || answer.type === 'addBlockAsked') {
                listening.said(answer);
                return;
            }
            if (!active) return;
            if (answer.type === 'drawn' && pending.current === answer.token) {
                // The page can report expiry while the fragment requested on ready is still in flight.
                if (answer.outcome !== 'shown') tell(cancel());
                pending.current = null;
                if (answer.outcome === 'shown' && hidden.current) listening.said(hidden.current);
                hidden.current = null;
            }
            if (answer.type === 'partsHidden' || answer.type === 'submenuShown') {
                if (pending.current && answer.type === 'partsHidden') {
                    hidden.current = answer;
                    return;
                }
                if (token && progress.kind !== 'drawn' && !pending.current) return;
            }
            loop.hear(answer);
            listening.said(answer);
        },
    }, current ? originOf(current.address) : null, box ?? unused, live?.wanted.mode ?? wanted.mode);
    const previous = useRef<{ ready: number; wanted: WantedPreview; token: string | null } | null>(null);
    const send = progress.kind === 'showing' || progress.kind === 'drawn' ? token : null;
    const { ready: replay, dispatch: follow } = loop;
    const retry = useRef(false);
    useLayoutEffect(() => {
        if (pending.current && (!active || pending.current !== send)) {
            tell(cancel());
            pending.current = null;
            hidden.current = null;
        }
    }, [active, send, tell]);

    useLayoutEffect(() => {
        if (waiting && stage.asked !== null) {
            dispatch({ type: 'withdraw' });
            follow({ type: 'visit' });
            previous.current = null;
            setLanded(null);
            return;
        }
        if (stage.missed && progress.kind === 'posting') {
            retry.current = true;
        }
        const resume = stage.missed && retry.current && progress.kind === 'showing';
        if (drawing && (stage.asked !== drawing.key || resume)) {
            retry.current = false;
            dispatch({ type: 'draw', drawing, retry: resume });
            follow({ type: 'visit' });
            if (stage.shown?.drawing.key === drawing.key) {
                replay();
            }
            previous.current = null;
            setLanded(null);
        }
    }, [drawing, stage, progress.kind, follow, replay, waiting]);

    useLayoutEffect(() => {
        if (!ready || !active) {
            return;
        }
        const before = previous.current?.ready === ready ? previous.current : null;
        for (const message of instructions(wanted, before?.wanted)) {
            if (!before || message.type !== 'mode') tell(message);
        }
        if (send && send !== before?.token && progress.kind === 'showing') {
            pending.current = send;
            hidden.current = null;
            tell(show(send));
        }
        previous.current = { ready, wanted, token: send };
    }, [ready, active, wanted, send, tell, progress.kind]);

    // Resizing the frame resets the drawer path. Reveal the selection after the new layout has run.
    const wasPhone = useRef(wanted.phone);
    const latest = useRef(wanted);
    latest.current = wanted;
    useLayoutEffect(() => {
        const returning = wasPhone.current && !wanted.phone;
        wasPhone.current = wanted.phone;
        if (!returning || !active || !ready || wanted.mode !== 'edit') return;
        let frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(() => {
                const { top, category } = latest.current;
                if (top) tell(open(top, category));
            });
        });
        return () => cancelAnimationFrame(frame);
    }, [wanted.phone, wanted.mode, active, ready, tell]);

    // A tokenised page can initially contain a saved fallback. Keep it covered until the fragment is acknowledged.
    useLayoutEffect(() => {
        if (stage.next && stage.next.key === key && landed?.key === key) {
            if (progress.kind === 'refused') {
                dispatch({ type: 'late', key });
            } else if (progress.kind === 'drawn' && ready) {
                dispatch({ type: 'loaded', key, finding: landed.finding === 'unreadable' ? 'drawn' : landed.finding });
            }
        }
    }, [stage.next, key, landed, progress.kind, ready]);

    const loading = stage.next?.key ?? null;
    useEffect(() => {
        if (loading === null) {
            return undefined;
        }

        return timers.after(LOAD_DEADLINE_MS, () => dispatch({ type: 'late', key: loading }));
    }, [loading, timers]);

    const leaving = stage.leaving?.key ?? null;
    useEffect(() => {
        if (leaving === null) {
            return undefined;
        }

        return timers.after(SWAP_FADE_MS, () => dispatch({ type: 'faded', key: leaving }));
    }, [leaving, timers]);

    const invalid = progress.kind === 'refused' && progress.path !== undefined;
    const awaitingPage = waiting || (awaitingCopy && (loop.updating || invalid));
    return {
        chosen,
        address,
        stage,
        standing: live ? { kind: 'current' } : previewStanding(draft, drawnFrom(stage, draft.revision)),
        refusal: loop.state.refusal,
        says: {
            ...stageSays(stage),
            ...(awaitingPage && !stage.shown && { verdict: 'loading' }),
            updating: !live?.visitFailed && (stage.next !== null || loop.slow),
        },
        loaded(key, frame) {
            const finding = frames.read(frame);
            if (live?.campaign || (live?.keeping && (token || stage.shown || finding === 'unreadable'))) {
                setLanded({ key, finding });
            } else {
                dispatch({ type: 'loaded', key, finding });
            }
        },
    };
}
