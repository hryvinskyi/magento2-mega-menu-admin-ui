/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Design and the placement of the draft these fixtures read, as the island holds them: the stored forms of
 * `editor-document-fixtures.ts` read by the domain's own parsers, so a fixture and what the server sends cannot
 * drift apart.
 */
import { parseDesign, type MenuDesign } from '../editor/domain/menu-design.ts';
import { parsePlacement, type Placement } from '../editor/domain/placement.ts';
import type { Tree } from '../editor/domain/tree.ts';
import type { EditorEvent } from '../editor/application/editor-state.ts';
import type { HeaderTakeover } from '../shared/domain/publication.ts';
import { DRAFT_REVISION, headerPlacement, loadedBase, storedDesign } from './editor-document-fixtures.ts';

/** A stored Design read as the island holds it; it throws rather than let a test run on half a Design. */
export function designOf(stored: unknown): MenuDesign {
    const parsed = parseDesign(stored, 'design');
    if (!parsed.ok) {
        throw new Error(`The fixture is no Design: ${parsed.path}`);
    }

    return parsed.design;
}

/** A stored placement read as the island holds it. */
export function placementOf(stored: unknown): Placement {
    const parsed = parsePlacement(stored, 'placement');
    if (!parsed.ok) {
        throw new Error(`The fixture is no placement: ${parsed.path}`);
    }

    return parsed.placement;
}

/** The Design the draft of these fixtures is read with. */
export const startingDesign = (): MenuDesign => designOf(storedDesign());

/** Where the draft of these fixtures places the menu as it is read. */
export const startingPlacement = (): Placement => placementOf(headerPlacement());

/** The draft read: `tree` at `revision`, with the Design and the placement the fixtures start from. */
export const readOf = (tree: Tree, revision: number = DRAFT_REVISION): EditorEvent =>
    ({ type: 'read', ...loadedBase, tree, design: startingDesign(), placement: startingPlacement(), revision, changed: 0 });

/** What an accepted save carried, beside the tree's own counter. */
export interface SavedWith {
    readonly design?: MenuDesign;
    readonly placement?: Placement;
    readonly headers?: readonly HeaderTakeover[];
}

/**
 * A save of the tree at `savedTree`, sent by the screen after its wait, was accepted at `at`; the Design and placement
 * it carried are the starting ones.
 */
export const savedOf = (revision: number, savedTree: number, at: number, carried: SavedWith = {}): EditorEvent<'saved'> => ({
    type: 'saved',
    revision,
    savedTree,
    savedDesign: carried.design ?? startingDesign(),
    savedPlacement: carried.placement ?? startingPlacement(),
    headers: carried.headers ?? [],
    at,
    asked: false,
});
