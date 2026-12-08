/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a person is doing to the tree right now, as one of three things and never a mix of them: nothing, dragging a
 * part with the mouse over the place it is above, or carrying a part with the keys to the place the arrows chose.
 *
 * Places are named by `slotKey`, so a place keeps its name while the tree is drawn again around it.
 */

interface Gestures {
    idle: Record<never, never>;
    /** A part is being dragged; `over` names the place it is above, null when it is above none. */
    dragging: { readonly partId: string; readonly over: string | null };
    /** A part is picked up with the keyboard; `at` names the place it would be put down in. */
    carrying: { readonly partId: string; readonly at: string };
}

export type GestureMode = keyof Gestures;

export type Gesture<M extends GestureMode = GestureMode> = { [P in M]: { readonly mode: P } & Gestures[P] }[M];

export const IDLE: Gesture<'idle'> = { mode: 'idle' };

const carriedIds: { readonly [M in GestureMode]: (gesture: Gesture<M>) => string | null } = {
    idle: () => null,
    dragging: (gesture) => gesture.partId,
    carrying: (gesture) => gesture.partId,
};

const markedSlots: { readonly [M in GestureMode]: (gesture: Gesture<M>) => string | null } = {
    idle: () => null,
    dragging: (gesture) => gesture.over,
    carrying: (gesture) => gesture.at,
};

/** The part being dragged or carried; null when none is. */
export const carriedBy = <M extends GestureMode>(gesture: Gesture<M>): string | null =>
    carriedIds[gesture.mode](gesture);

/** The place that is marked as where the part would land; null when none is. */
export const markedBy = <M extends GestureMode>(gesture: Gesture<M>): string | null =>
    markedSlots[gesture.mode](gesture);
