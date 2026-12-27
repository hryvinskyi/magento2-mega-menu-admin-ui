/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The storefront's preview of the menu on the screen: the drafts, the frames and the messages between them are the
 * preview's own, and what is the menu's goes into it here — its protocol, the store view and the visit it is drawn
 * for, what a draft is kept as, and who hears that the newest one is on the stage.
 */
import type { RefObject } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
    cancel, mode, open, readFromThePreview, show, type FromThePreview, type ToThePreview,
} from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import {
    usePreview as useStorefrontPreview,
    type DraftKeeping as PreviewedDraftKeeping,
    type LoadedFrame,
    type PreviewFrames,
    type PreviewMessages,
    type StageFrames,
    type StageSaying,
} from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import type { Timers } from '../application/autosave.ts';
import { rereadCampaign, type CampaignPreview } from '../application/campaign-preview.ts';
import type { DraftOnScreen } from '../application/editor-state.ts';
import {
    instructions, refusedByPlace, type DraftKeeping, type DrawnDraft, type WantedPreview,
} from '../application/live-preview.ts';
import type { DraftContent } from '../application/ports.ts';
import {
    chosenPreview, drawnFrom, previewStanding, type PreviewStanding, type StorePreview,
} from '../application/preview.ts';
import type { AddressAsk, PreviewAddressing, Viewed } from '../application/view-as.ts';
import type { Tree } from '../domain/tree.ts';

export interface LiveControls {
    /** The menu on the screen is a campaign, which the storefront shows only from a kept draft. */
    readonly campaign?: boolean;
    /** The campaign on the screen of an admin who may not change it, with the copy the shop made of it. */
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

/** What the preview tells the screen, and where the screen hears it. */
export interface PreviewListening {
    /** The messages posted to this page. */
    readonly messages: PreviewMessages;
    /** Hands the screen what the preview said. */
    readonly said: (saying: FromThePreview) => void;
}

export interface PreviewControls {
    /** The store view the frame is drawn for; null when the shop has no preview. */
    readonly chosen: StorePreview | null;
    /** The frames on the stage. */
    readonly stage: StageFrames;
    readonly standing: PreviewStanding;
    /** Why the last draft was not drawn, until one is: the place at fault, null when none is known. */
    readonly refusal: string | null | undefined;
    readonly says: StageSaying;
    /** The page of the drawing under `key` has loaded: finds out what it shows. */
    readonly loaded: (key: string, frame: LoadedFrame) => void;
}

const TALK = { read: readFromThePreview, show, cancel, mode };

/** The messages of the menu's own that say what a person did in the frame. */
const ACTS: readonly FromThePreview['type'][] = ['addBlockAsked'];

/** A page nothing is heard on. */
const SILENCE: PreviewMessages = { listen: () => () => undefined };

/** How the storefront stands for a region that follows what is saved and says nothing about its parts. */
const AS_IT_COMES: WantedPreview = {
    mode: 'edit', phone: false, top: null, selected: null, label: '', category: undefined, manual: false,
};

/** How long the draft stands unchanged before it is checked. */
const QUIET_MS = 1000;

/** How the drafts on the screen are kept; null for a preview that shows what is saved. */
function keepingOf(live: LiveControls | undefined, storeId: number | null): PreviewedDraftKeeping<DraftContent> | null {
    if (live?.persisted) {
        return rereadCampaign(live.persisted);
    }

    return live?.keeping && storeId !== null ? refusedByPlace(live.keeping, live.whereIs) : null;
}

/** The draft once it has stood unchanged for long enough to be checked. */
function useQuiet(content: DraftContent, keeping: DraftKeeping | null | undefined, timers: Timers): DraftContent | null {
    const [quiet, setQuiet] = useState<DraftContent | null>(null);
    useLayoutEffect(
        () => (keeping ? timers.after(QUIET_MS, () => setQuiet(content)) : undefined),
        [content, keeping, timers]
    );

    return quiet;
}

/** Leaving the phone resizes the frame, which closes what was open. It is opened again after the new layout has run. */
function useOpenAgainAfterPhone(wanted: WantedPreview, connected: boolean, tell: (message: ToThePreview) => void): void {
    const wasPhone = useRef(wanted.phone);
    const latest = useRef(wanted);
    latest.current = wanted;
    useLayoutEffect(() => {
        const returning = wasPhone.current && !wanted.phone;
        wasPhone.current = wanted.phone;
        if (!returning || !connected || wanted.mode !== 'edit') {
            return undefined;
        }
        let frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(() => {
                const { top, category } = latest.current;
                if (top) {
                    tell(open(top, category));
                }
            });
        });

        return () => cancelAnimationFrame(frame);
    }, [wanted.phone, wanted.mode, connected, tell]);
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
    box?: RefObject<HTMLDivElement>
): PreviewControls {
    const chosen = chosenPreview(previews, picked);
    const storeId = chosen?.storeId ?? null;
    const { tree, design, placement } = draft;
    const content = useMemo((): DraftContent => ({ tree, design, placement }), [tree, design, placement]);
    const { visit, addressing, persisted } = live ?? {};
    const wanted = live?.wanted ?? AS_IT_COMES;
    const waiting = live?.signing === true || live?.visitFailed === true;
    const { stage, says, refusal, drawn, connected, tell, loaded } =
        useStorefrontPreview<DraftContent, WantedPreview, FromThePreview>({
            talk: TALK,
            acts: ACTS,
            kept: persisted?.token,
            frames,
            messages: listening?.messages ?? SILENCE,
            timers,
            box,
            draft: content,
            keeping: keepingOf(live, storeId),
            page: {
                key: JSON.stringify([storeId, visit ?? viewed?.key]),
                address: !chosen || waiting ? null : viewed?.address ?? chosen.address,
                asking: live?.signing,
                revision: live ? 0 : draft.revision,
                onlyWithDraft: live?.campaign,
            },
            signAgain: addressing && visit ? (signal) => addressing.addressOf(visit, signal) : null,
            wanted,
            instructions,
            said: listening?.said,
        });

    const quiet = useQuiet(content, live?.keeping, timers);
    const publish = live?.onDrawn;
    useLayoutEffect(() => {
        if (!publish || drawn === null || quiet !== content || storeId === null) {
            return undefined;
        }
        const { token, barRoom } = drawn.saying;
        publish({ token, storeId, ...(barRoom && { barRoom }) }, drawn.keepAgain ?? undefined);

        return () => publish(null);
    }, [publish, drawn, quiet, content, storeId]);

    useOpenAgainAfterPhone(wanted, connected, tell);

    // While no page may be asked for, whoever signs its address or finds the fault in the draft says why
    const pageless = waiting || (stage.asked === null && typeof refusal?.reason === 'string');

    return {
        chosen,
        stage,
        standing: live ? { kind: 'current' } : previewStanding(draft, drawnFrom(stage, draft.revision)),
        refusal: refusal === null ? undefined : refusal.reason,
        says: pageless && stage.shown === null ? { ...says, verdict: 'loading' } : says,
        loaded,
    };
}
