/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * One place a picked-up part could be put down, drawn between the rows of the tree while a part is picked up.
 *
 * A place the kinds accept shows where the part would land when the mouse is over it or the arrow keys have chosen
 * it. A place they refuse shows nothing of the sort: it is marked as one the part will not go in, and still takes a
 * drop, so that the menu can say why the part stays where it was.
 *
 * The place is for the mouse and is hidden from assistive technology: those who use the keys are walked through the
 * places that take the part, and told about each in words.
 */
import type { JSX } from 'preact';
import type { TreeActions } from './use-tree-gesture.ts';
import type { DropSlot } from './tree-layout.ts';

export interface TreeSlotProps {
    readonly slot: DropSlot;
    /** Whether the part would land here: the mouse is over it, or the keys have chosen it. */
    readonly marked: boolean;
    readonly actions: Pick<TreeActions, 'dragOver' | 'dragLeave' | 'drop'>;
}

/** How far a list of parts is set in from the edge of the tree, per level, as the design draws it. */
export const INDENT_PX = 18;

export function TreeSlot({ slot, marked, actions }: TreeSlotProps): JSX.Element {
    return (
        <div
            class="mega-menu-tree__slot"
            aria-hidden="true"
            data-slot-parent={slot.parentId ?? ''}
            data-slot-index={slot.index}
            data-offered={slot.refusal === null}
            data-marked={marked}
            style={{ marginInlineStart: `${String(slot.depth * INDENT_PX)}px` }}
            onDragOver={(event) => actions.dragOver(event, slot)}
            onDragLeave={() => actions.dragLeave(slot)}
            onDrop={(event) => actions.drop(event, slot)}
        />
    );
}
