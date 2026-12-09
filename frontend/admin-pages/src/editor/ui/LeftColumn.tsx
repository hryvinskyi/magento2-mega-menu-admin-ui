/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The column the menu stands in: which one of its panes is shown, and where the keyboard is left when that changes.
 *
 * The column is 372 px wide and holds one pane at a time — the menu's tree, the chosen part's settings, or what may
 * be added to the menu. It cannot hold two of them at that width, and the storefront beside it is what a person
 * reads while they work, so the settings of a part open where the tree was and a way back shows the tree again.
 *
 * Which pane that is, is read here from two facts the screen already holds — the part it has chosen and what the
 * person is adding — and from nothing else, so there is no second place that could disagree about what the column
 * shows.
 *
 * A pane that opens takes the keyboard with it: what was clicked to open it has left the document, so without this
 * the keyboard would be left on the page's body with nothing to go back to. The way out of a pane puts the keyboard
 * on the row of the part the pane was opened on, or on the control that opened it when no part was.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Part } from '../domain/tree.ts';
import { ADD_OPENER } from './TreeRegion.tsx';

/** What the menu's column is showing. */
export type LeftPane = 'tree' | 'part' | 'add';

/** Something being added to the menu, and where it lands: inside one part, or at the end of the bar. */
export interface Adding {
    /** The part what is added stands inside; null for the end of the bar. */
    readonly into: string | null;
}

/** Which pane the screen's own facts put in the column: what is being added, else the chosen part, else the tree. */
export function paneOf(part: Part | null, adding: Adding | null): LeftPane {
    if (adding !== null) {
        return 'add';
    }

    return part === null ? 'tree' : 'part';
}

/** The way out of a pane: the one control a pane's head draws. */
const WAY_BACK = '[data-pane-head] button';

export interface LeftColumnProps {
    /** The part whose settings the column shows; null when it shows none. */
    readonly part: Part | null;
    /** What the person is adding to the menu; null when they are adding nothing. */
    readonly adding: Adding | null;
    /** The menu's tree, which the column shows when it shows neither of the others. */
    readonly tree: ComponentChildren;
    /** The chosen part's settings. */
    readonly settings: ComponentChildren;
    /** What may be added to the menu. */
    readonly additions: ComponentChildren;
}

export function LeftColumn(props: LeftColumnProps): JSX.Element {
    const pane = paneOf(props.part, props.adding);
    const column = useRef<HTMLDivElement | null>(null);
    const standing = useRef<LeftPane>(pane);
    // The part the open pane was opened on: the one whose settings it shows, or the one it adds inside. Its row is
    // drawn afresh once the tree is back, so it is found again by the part it draws rather than kept as an element
    // of its own.
    const opened = useRef<string | null>(null);
    opened.current = props.part?.id ?? props.adding?.into ?? opened.current;

    useEffect(() => {
        const root = column.current;
        // The column opened on this pane rather than changed to it: nothing moved, so the keyboard stays where the
        // person left it.
        if (standing.current === pane || root === null) {
            return;
        }
        standing.current = pane;
        if (pane !== 'tree') {
            root.querySelector<HTMLElement>(WAY_BACK)?.focus();

            return;
        }
        const row = opened.current === null
            ? null
            : root.querySelector<HTMLElement>(`[data-part-id="${opened.current}"]`);
        opened.current = null;
        (row ?? root.querySelector<HTMLElement>(`#${ADD_OPENER}`))?.focus();
    }, [pane]);

    const panes: { readonly [P in LeftPane]: ComponentChildren } = {
        tree: props.tree,
        part: props.settings,
        add: props.additions,
    };

    return <div class="mega-menu-editor__column" ref={column}>{panes[pane]}</div>;
}
