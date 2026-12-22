/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useCallback, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import type { FromThePreview } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import type { Timers } from '../application/autosave.ts';
import { replacementToken, type CampaignPreview } from '../application/campaign-preview.ts';
import {
    initialPreview, livePreview, type DraftKeeping, type DrawnDraft, type WantedPreview,
} from '../application/live-preview.ts';
import type { DraftContent } from '../application/ports.ts';
import { LOAD_DEADLINE_MS } from '../application/preview.ts';
import type { AddressAsk, PreviewAddressing } from '../application/view-as.ts';
import type { Tree } from '../domain/tree.ts';

export interface LiveControls {
    readonly campaign?: boolean;
    readonly persisted?: CampaignPreview | undefined;
    readonly visitFailed?: boolean;
    readonly keeping: DraftKeeping | null;
    /** The place of a fault the engine found in a tree, in the words the person knows it by. */
    readonly whereIs: (path: string, tree: Tree) => string;
    readonly wanted: WantedPreview;
    readonly onDrawn?: ((answer: DrawnDraft | null, replace?: () => void) => void) | undefined;
    readonly addressing: PreviewAddressing | null;
    readonly visit: AddressAsk | null;
    readonly signing: boolean;
}

const empty: WantedPreview = {
    mode: 'edit', phone: false, top: null, selected: null, label: '', category: undefined, manual: false,
};

/** How long a drawing may take before the screen says the preview is being updated. */
const SLOW_MS = 1000;

/** How long the draft stands unchanged before it is checked. */
const QUIET_MS = 1000;

/** An edit is drawn as soon as the drawing before it has ended. Its checks wait until the edits have stopped. */
export function useLivePreview(
    { tree, design, placement }: DraftContent, controls: LiveControls | undefined,
    timers: Timers, storeId: number | null, visitKey: string
) {
    const keeping = storeId === null ? null : controls?.keeping;
    const wanted = controls?.wanted ?? empty;
    const campaign = controls?.persisted;
    const waiting = controls?.signing || controls?.visitFailed;
    const [state, dispatch] = useReducer(livePreview, wanted, initial => initialPreview(initial, campaign?.token));
    const { progress, sequence, token } = state;
    const content = useMemo(() => ({ tree, design, placement }), [tree, design, placement]);
    const latest = useRef(content);
    const whereIs = useRef(controls?.whereIs);
    whereIs.current = controls?.whereIs;
    const [slow, setSlow] = useState<number | null>(null);
    const [quiet, setQuiet] = useState<DraftContent | null>(null);
    const [activeVisit, setActiveVisit] = useState(visitKey);
    const [signed, setSigned] = useState<{ visit: string; address: string; serial: number } | null>(null);

    useLayoutEffect(() => dispatch({ type: 'want', wanted }), [wanted]);
    useLayoutEffect(() => {
        if (!keeping) {
            return;
        }
        latest.current = content;
        dispatch({ type: 'edit' });
        return timers.after(QUIET_MS, () => setQuiet(content));
    }, [content, keeping, timers]);
    useLayoutEffect(() => {
        if (state.waiting) {
            dispatch({ type: 'newest' });
        }
    }, [state.waiting, progress.kind]);

    useLayoutEffect(() => {
        if (!keeping || (progress.kind !== 'posting' && progress.kind !== 'expired')) {
            return;
        }
        const controller = new AbortController();
        const sent = latest.current;
        void keeping.keep(sent, token, controller.signal).then(
            answer => {
                if (!controller.signal.aborted) {
                    dispatch({ type: 'kept', sequence, answer: 'path' in answer
                        ? { path: whereIs.current?.(answer.path, sent.tree) ?? answer.path } : answer });
                }
            },
            () => {
                if (!controller.signal.aborted) {
                    dispatch({ type: 'failed', sequence });
                }
            }
        );
        return () => controller.abort();
    }, [keeping, progress.kind, sequence, token]);

    const visit = controls?.visit;
    const addressing = controls?.addressing;
    useLayoutEffect(() => {
        if (!campaign || progress.kind !== 'expired') return;
        const controller = new AbortController();
        const { signal } = controller;
        void campaign.loading.read(signal, campaign.version).then(
            loaded => replacementToken(campaign, loaded),
            () => null
        ).then(replacement => {
            if (signal.aborted) return;
            dispatch(replacement ? { type: 'kept', sequence, answer: { token: replacement } }
                : { type: 'failed', sequence });
        });
        return () => controller.abort();
    }, [campaign, progress.kind, sequence]);

    useLayoutEffect(() => {
        if (progress.kind !== 'renewing' || waiting) {
            return;
        }
        if (!addressing || !visit) {
            dispatch({ type: 'failed', sequence });
            return;
        }
        const controller = new AbortController();
        const failed = () => {
            if (!controller.signal.aborted) {
                dispatch({ type: 'failed', sequence });
            }
        };
        void addressing.addressOf(visit, controller.signal).then(address => {
            if (address === null) {
                failed();
            } else if (!controller.signal.aborted) {
                setSigned(previous => ({ visit: visitKey, address, serial: (previous?.serial ?? 0) + 1 }));
            }
        }, failed);
        return () => controller.abort();
    }, [progress.kind, addressing, visit, visitKey, sequence, waiting]);

    useLayoutEffect(() => {
        if (progress.kind === 'showing' && !waiting) {
            return timers.after(LOAD_DEADLINE_MS, () => dispatch({ type: 'failed', sequence }));
        }
        return;
    }, [progress.kind, sequence, timers, visitKey, waiting]);

    const publish = controls?.onDrawn;
    useLayoutEffect(() => {
        if (publish && !waiting && !state.waiting && activeVisit === visitKey && quiet === content && storeId !== null && progress.kind === 'drawn') {
            const { token, barRoom } = progress.answer;
            const replace = state.checksRetried ? undefined : () => dispatch({ type: 'checksExpired', token });
            publish({ token, storeId, ...(barRoom && { barRoom }) }, replace);
            return () => publish(null);
        }
        return;
    }, [publish, quiet, content, storeId, progress, state.checksRetried, state.waiting, waiting, activeVisit, visitKey]);

    const updating = !!(keeping || campaign) && progress.kind !== 'drawn' && progress.kind !== 'refused';
    useLayoutEffect(
        () => (updating ? timers.after(SLOW_MS, () => setSlow(sequence)) : undefined),
        [updating, sequence, timers]
    );

    const ready = useCallback(() => {
        setActiveVisit(visitKey);
        dispatch({ type: 'ready' });
    }, [visitKey]);
    const hear = (answer: FromThePreview) => {
        if (answer.type === 'ready') {
            ready();
        }
        if (answer.type === 'drawn') {
            dispatch({ type: 'drawn', answer });
        }
    };
    return {
        state, hear, ready, dispatch,
        signed: signed?.visit === visitKey ? signed : null,
        updating: controls?.signing || updating,
        slow: controls?.signing || (updating && slow === sequence),
    };
}
