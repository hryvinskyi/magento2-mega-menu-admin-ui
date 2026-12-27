/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the preview says about itself beside the screen, and which store view it is drawn for.
 *
 * The preview is the storefront drawing the last saved draft, so it can only follow the screen as the draft saves:
 * it is a moment behind a change that is not saved yet, or saved and not yet drawn again, and it is frozen — shows
 * the last saved draft and no more — while the saving cannot go on. Each reason it is frozen reads differently,
 * because each asks something different of the person.
 *
 * Nothing here is stored beside the draft: how the preview stands is read from where the saving stands and from the
 * revision of the draft the drawing on the stage was drawn from.
 */
import type { StageFrames } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import { autosaveStopped, unsaved, type DraftOnScreen, type SaveStanding, type SaveStandingKind } from './editor-state.ts';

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

/** The revision of the saved draft the preview shows; `screen`'s own while no drawing was ever asked for. */
export const drawnFrom = (stage: StageFrames, screen: number): number => stage.from ?? screen;
