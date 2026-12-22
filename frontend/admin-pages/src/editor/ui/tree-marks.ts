/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The marks a row of the tree carries after the part's name: each a glyph that says one thing about the part — that
 * a rule decides when it shows, that it has a design of its own — named in words for whoever cannot see it.
 *
 * What marks a part is the screen's to say, one marking at a time, so a feature adds its marking to the list the
 * screen hands the tree and the tree draws whatever it is handed, in that order.
 */
import { createContext } from 'preact';
import type { Part } from '../domain/tree.ts';

/** The colour a mark is drawn in: a fault, a warning, or a fact of the part. */
export type MarkTone = 'error' | 'warning' | 'accent';

export interface TreeMark {
    /** The glyph of the kit's set. */
    readonly icon: string;
    /** What the mark says; translated. */
    readonly label: string;
    readonly tone: MarkTone;
    /** Drawn filled, as a fault is. */
    readonly filled?: boolean | undefined;
    /** The part's name is read quieter, as a part the preview does not show is. */
    readonly mutesName?: boolean | undefined;
}

/** The marks one feature puts on a part; none when it has nothing to say about it. */
export type PartMarking = (part: Part) => readonly TreeMark[];

/** What the checks say of a part, for a row outside the tree: a link of a block has a row only in the block's own pane. */
export const CheckedParts = createContext<PartMarking | undefined>(undefined);

/** How many marks a row has room for; the ones after them are not drawn. */
export const MARKS_PER_ROW = 8;

/** The marks of a part's row, in the order the markings are given, as many of them as the row has room for. */
export const marksOf = (markings: readonly PartMarking[], part: Part): readonly TreeMark[] =>
    markings.flatMap((marking) => marking(part)).slice(0, MARKS_PER_ROW);
