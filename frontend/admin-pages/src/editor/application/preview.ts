/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the preview says about itself beside the screen, which store view it is drawn for, and how the frames on its
 * stage follow one another.
 *
 * The preview is the storefront drawing the last saved draft, so it can only follow the screen as the draft saves:
 * it is a moment behind a change that is not saved yet, or saved and not yet drawn again, and it is frozen — shows
 * the last saved draft and no more — while the saving cannot go on. Each reason it is frozen reads differently,
 * because each asks something different of the person.
 *
 * The stage never shows an empty frame. Each drawing of the preview loads in a frame of its own, out of sight, while
 * the drawing before it stays on the stage; once its page has loaded it is swapped in, and the one before it fades
 * out under it. A drawing asked for while another still loads takes its place, so only the newest is ever swapped
 * in. One that is refused, or does not arrive in time, leaves the stage as it was and is said not to have come.
 *
 * Nothing here is stored beside the draft: how the preview stands is read from where the saving stands and from the
 * revision of the draft the drawing on the stage was drawn from.
 */
import { autosaveStopped, unsaved, type DraftOnScreen, type SaveStanding, type SaveStandingKind } from './editor-state.ts';
import type { FrameFinding } from './ports.ts';

/** How long a drawing may take to arrive before it is said not to have come, in milliseconds. */
export const LOAD_DEADLINE_MS = 30_000;

/** How long the drawing swapped in takes to fade in over the one before it, which then leaves, in milliseconds. */
export const SWAP_FADE_MS = 200;

/** The signed address at which the storefront draws the saved draft for one store view the menu serves. */
export interface StorePreview {
    readonly storeId: number;
    readonly address: string;
}

interface PreviewStandings {
    /** The preview shows the draft as saved. */
    current: Record<never, never>;
    /** The screen holds a change the preview does not show yet: it is not saved, or saved and not drawn again. */
    behind: Record<never, never>;
    /** The saving has stopped because the engine will not read the tree: the place of the fault. */
    frozenByTree: { readonly path: string };
    /** The saving has stopped because someone else saved the draft. */
    frozenBySomeoneElse: Record<never, never>;
    /**
     * The saving has stopped because the last save failed as a request, or was refused for the Design or the
     * placement, whose faults have no place in the preview to name.
     */
    frozenByFailure: Record<never, never>;
}

export type PreviewStandingKind = keyof PreviewStandings;

export type PreviewStanding<K extends PreviewStandingKind = PreviewStandingKind> =
    { [P in K]: { readonly kind: P } & PreviewStandings[P] }[K];

const BEHIND: PreviewStanding<'behind'> = Object.freeze({ kind: 'behind' });

/** How the saving's standing reads for a preview that cannot catch up with the screen. */
const whileBehind: { readonly [K in SaveStandingKind]: (standing: SaveStanding<K>) => PreviewStanding } = {
    fresh: () => BEHIND,
    sending: () => BEHIND,
    saved: () => BEHIND,
    refusedTree: (standing) => ({ kind: 'frozenByTree', path: standing.path }),
    refusedDesign: () => ({ kind: 'frozenByFailure' }),
    refusedPlacement: () => ({ kind: 'frozenByFailure' }),
    stale: () => ({ kind: 'frozenBySomeoneElse' }),
    failed: () => ({ kind: 'frozenByFailure' }),
};

const readWhileBehind = <K extends SaveStandingKind>(standing: SaveStanding<K>): PreviewStanding =>
    whileBehind[standing.kind](standing);

/**
 * How the preview stands beside the screen.
 *
 * @param draft The draft on the screen.
 * @param drawnFrom The revision of the saved draft the frame was last drawn from.
 */
export function previewStanding(draft: DraftOnScreen, drawnFrom: number): PreviewStanding {
    if (unsaved(draft) || autosaveStopped(draft)) {
        return readWhileBehind(draft.standing);
    }

    return drawnFrom === draft.revision ? { kind: 'current' } : BEHIND;
}

/**
 * The store view's preview the region draws: the one picked when the menu has a preview for it, otherwise the first
 * the menu has. Null when the shop has no preview at all.
 */
export function chosenPreview(previews: readonly StorePreview[], picked: number | null): StorePreview | null {
    return previews.find((preview) => preview.storeId === picked) ?? previews[0] ?? null;
}

/** What the person is told about the stage: nothing yet while its first page loads, or what the page on it turned out to be. */
export type FrameVerdict = 'loading' | 'drawn' | 'switchedOff' | 'refused';

/** What each thing a loaded frame can show comes to: an unreadable frame is one the storefront refused to give. */
export const verdictOf: { readonly [K in FrameFinding]: Exclude<FrameVerdict, 'loading'> } = Object.freeze({
    drawn: 'drawn',
    switchedOff: 'switchedOff',
    unreadable: 'refused',
});

/** One drawing of the preview: a frame at one address, drawn from one revision of the saved draft. */
export interface PreviewDrawing {
    /** Tells one drawing from another: it names the store view, the revision and the visit it is drawn for. */
    readonly key: string;
    readonly address: string;
    /** The revision of the saved draft it is drawn from. */
    readonly revision: number;
}

/** The drawing on the stage, and what its page turned out to be. */
export interface ShownDrawing {
    readonly drawing: PreviewDrawing;
    readonly verdict: Exclude<FrameVerdict, 'loading'>;
}

/** The frames on the stage: at most one shown, one loading out of sight, and one fading out under the one shown. */
export interface StageFrames {
    /** The drawing the person sees; null until a first one has loaded. */
    readonly shown: ShownDrawing | null;
    /** The drawing loading out of sight, to be swapped in once its page has loaded. */
    readonly next: PreviewDrawing | null;
    /** The drawing that was on the stage before the one shown, while the one shown fades in over it. */
    readonly leaving: PreviewDrawing | null;
    /** The last drawing asked for was refused, or did not arrive in time. */
    readonly missed: boolean;
    /** The key of the last drawing asked for: a drawing asked for again is asked for once. */
    readonly asked: string | null;
    /**
     * The revision of the saved draft the preview shows: the drawing's on the stage; until one is, the first drawing's
     * asked for; null while none has been.
     */
    readonly from: number | null;
}

interface StageEvents {
    /** A different visit is being signed. Only the already visible page may remain. */
    withdraw: object;
    /** A drawing is asked for: the store view, the revision or the visit changed. */
    draw: { readonly drawing: PreviewDrawing; readonly retry?: boolean };
    /** A drawing's page has loaded, and was found to show `finding`. */
    loaded: { readonly key: string; readonly finding: FrameFinding };
    /** The wait for a drawing is over. */
    late: { readonly key: string };
    /** A drawing that left the stage has faded out. */
    faded: { readonly key: string };
}

export type StageEventType = keyof StageEvents;

export type StageEvent<K extends StageEventType = StageEventType> =
    { [P in K]: { readonly type: P } & StageEvents[P] }[K];

/** The stage with the drawing loading given up: it was refused or is late, and the stage stays as it was. */
const missedNext = (stage: StageFrames): StageFrames => ({ ...stage, next: null, missed: true });

/** The stage with the drawing loading swapped in, the one before it fading out under it. */
const swappedIn = (stage: StageFrames, drawing: PreviewDrawing, verdict: ShownDrawing['verdict']): StageFrames => ({
    ...stage,
    shown: { drawing, verdict },
    next: null,
    leaving: stage.shown?.drawing ?? null,
    missed: false,
    from: drawing.revision,
});

/** What the loaded page of the drawing loading does to the stage: one that could be read is swapped in. */
const landing: { readonly [K in FrameFinding]: (stage: StageFrames, drawing: PreviewDrawing) => StageFrames } = {
    drawn: (stage, drawing) => swappedIn(stage, drawing, 'drawn'),
    switchedOff: (stage, drawing) => swappedIn(stage, drawing, 'switchedOff'),
    unreadable: (stage) => missedNext(stage),
};

const onStage: { readonly [K in StageEventType]: (stage: StageFrames, event: StageEvent<K>) => StageFrames } = {
    withdraw: stage => ({ ...stage, next: null, asked: null, missed: false }),
    draw: (stage, { drawing, retry }) => {
        if (stage.asked === drawing.key && !(retry && stage.missed)) {
            return stage;
        }

        return {
            ...stage,
            next: stage.shown?.drawing.key === drawing.key ? null : drawing,
            missed: false,
            asked: drawing.key,
            from: stage.from ?? drawing.revision,
        };
    },
    loaded: (stage, { key, finding }) => {
        if (stage.next?.key === key) {
            return landing[finding](stage, stage.next);
        }
        // The page on the stage loaded again: what it shows now is read again.
        if (stage.shown?.drawing.key === key) {
            return { ...stage, shown: { drawing: stage.shown.drawing, verdict: verdictOf[finding] } };
        }

        return stage;
    },
    late: (stage, { key }) => (stage.next?.key === key ? missedNext(stage) : stage),
    faded: (stage, { key }) => (stage.leaving?.key === key ? { ...stage, leaving: null } : stage),
};

/** The stage after `event`. */
export const previewStage = <K extends StageEventType>(stage: StageFrames, event: StageEvent<K>): StageFrames =>
    onStage[event.type](stage, event);

/** The stage before anything has loaded: the first drawing on its way, or nothing when there is nothing to draw. */
export const firstStage = (drawing: PreviewDrawing | null): StageFrames => ({
    shown: null,
    next: drawing,
    leaving: null,
    missed: false,
    asked: drawing?.key ?? null,
    from: drawing?.revision ?? null,
});

/** What the stage says about its frames. */
export interface StageSaying {
    /** What the person is told about the page on the stage. */
    readonly verdict: FrameVerdict;
    /** A drawing is on its way. */
    readonly updating: boolean;
    /** The page on the stage stays because the drawing that should have taken its place did not come. */
    readonly missed: boolean;
}

/** What the stage says: a stage with nothing on it is loading while its first drawing is on the way, else refused. */
export function stageSays(stage: StageFrames): StageSaying {
    const empty: FrameVerdict = stage.next === null ? 'refused' : 'loading';

    return {
        verdict: stage.shown?.verdict ?? empty,
        updating: stage.next !== null,
        missed: stage.missed && stage.shown !== null,
    };
}

/** The revision of the saved draft the preview shows; `screen`'s own while no drawing was ever asked for. */
export const drawnFrom = (stage: StageFrames, screen: number): number => stage.from ?? screen;
