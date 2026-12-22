/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The column the menu stands in: its three tabs, which one of its panes the open tab shows, and where the keyboard
 * is left when that changes.
 *
 * The column is 372 px wide and holds one pane at a time. Items holds the menu's tree, the picked part's settings, or
 * what may be added to the menu; Design holds the menu's own Design, or the picked part's; Placement holds where the
 * menu is shown. It cannot hold two of them at that width, and the storefront beside it is what a person reads while
 * they work, so the settings of a part open where the tree was and a way back shows the tree again. The tree is on
 * Items alone: on the other two tabs a part is picked in the preview.
 *
 * Which pane that is, is read here from three facts the screen already holds — the tab, the part it has picked and
 * what the person is adding — and from nothing else, so there is no second place that could disagree about what the
 * column shows.
 *
 * A pane that opens takes the keyboard with it: what was clicked to open it has left the document, so without this
 * the keyboard would be left on the page's body with nothing to go back to. A pane with a way back puts the keyboard
 * on it; one without leaves it on the open tab. The way back to the tree puts the keyboard on the row of the part
 * the pane was opened on (of what holds it, for a part the tree draws no row for), or on the control that opened it
 * when no part was. A tab a person picked keeps the
 * keyboard: they are moving along the tabs.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { EditorTab } from '../application/editor-state.ts';
import type { Part } from '../domain/tree.ts';
import { EditorTabs } from './EditorTabs.tsx';
import { ADD_OPENER } from './TreeRegion.tsx';
import type { TreeMemory } from './use-tree-gesture.ts';

/** What the menu's column is showing. */
export type LeftPane = 'tree' | 'part' | 'add' | 'menuDesign' | 'partDesign' | 'place';

/** Something being added to the menu, and where it lands: inside one part, or at the end of the bar. */
export interface Adding {
    /** The part what is added stands inside; null for the end of the bar. */
    readonly into: string | null;
}

/** Which pane each tab shows, from the part picked and what is being added. */
const panesOn: { readonly [T in EditorTab]: (part: Part | null, adding: Adding | null) => LeftPane } = {
    items: (part, adding) => {
        if (adding !== null) {
            return 'add';
        }

        return part === null ? 'tree' : 'part';
    },
    design: (part) => (part === null ? 'menuDesign' : 'partDesign'),
    place: () => 'place',
};

/**
 * Which pane the screen's own facts put in the column: on Items what is being added, else the picked part, else the
 * tree; on Design the picked part's design, else the menu's; on Placement its card.
 */
export const paneOf = (tab: EditorTab, part: Part | null, adding: Adding | null): LeftPane =>
    panesOn[tab](part, adding);

/** The way out of a pane: the one control a pane's head draws. */
const WAY_BACK = '[data-pane-head] button';

/** The tab that is open. */
const OPEN_TAB = '.hui-segmented [aria-pressed="true"]';

/** The group of tabs. */
const TABS = '.hui-segmented';

export interface LeftColumnProps {
    readonly focus?: { field: string | null } | null;
    /** The tab that is open. */
    readonly tab: EditorTab;
    /** A tab was picked. */
    readonly onTab: (tab: EditorTab) => void;
    /** The picked part; null when none is. */
    readonly part: Part | null;
    /** What the person is adding to the menu; null when they are adding nothing. */
    readonly adding: Adding | null;
    /** The menu's tree, which Items shows when it shows neither of the others. */
    readonly tree: (memory: TreeMemory) => ComponentChildren;
    /** The picked part's settings, on Items. */
    readonly settings: ComponentChildren;
    /** What may be added to the menu, on Items. */
    readonly additions: ComponentChildren;
    /** The menu's own Design, on Design with nothing picked. */
    readonly menuDesign: ComponentChildren;
    /** The picked part's own design, on Design. */
    readonly partDesign: ComponentChildren;
    /** Where the menu is shown, on Placement. */
    readonly placement: ComponentChildren;
}

export function LeftColumn(props: LeftColumnProps): JSX.Element {
    const pane = paneOf(props.tab, props.part, props.adding);
    const column = useRef<HTMLDivElement | null>(null);
    const standing = useRef<LeftPane>(pane);
    const focusedRequest = useRef(props.focus);
    // The part the open pane was opened on: the one whose settings it shows, or the one it adds inside. Its row is
    // drawn afresh once the tree is back, so it is found again by the part it draws rather than kept as an element
    // of its own.
    const memory = useRef<TreeMemory>({ opened: null, collapsed: null }).current;
    memory.opened = props.part?.id ?? props.adding?.into ?? memory.opened;

    useEffect(() => {
        const root = column.current;
        if (root && props.focus && props.focus !== focusedRequest.current) {
            focusedRequest.current = props.focus;
            standing.current = pane;
            const field = props.focus.field;
            const control = field && Array.from(root.querySelectorAll<HTMLElement>('[id]')).find(el => el.id === field);
            const target = control || root.querySelector<HTMLElement>(WAY_BACK) || root.querySelector<HTMLElement>(OPEN_TAB);
            target?.focus();
            target?.scrollIntoView?.({ block: 'nearest' });
            return;
        }
        // The column opened on this pane rather than changed to it: nothing moved, so the keyboard stays where the
        // person left it.
        if (standing.current === pane || root === null) {
            return;
        }
        standing.current = pane;
        const focused = root.ownerDocument.activeElement;
        if (focused !== null && root.querySelector(TABS)?.contains(focused) === true) {
            return;
        }
        if (pane !== 'tree') {
            (root.querySelector<HTMLElement>(WAY_BACK) ?? root.querySelector<HTMLElement>(OPEN_TAB))?.focus();

            return;
        }
        const row = memory.opened === null
            ? null
            : Array.from(root.querySelectorAll<HTMLElement>('[data-part-id]'))
                .find(item => item.dataset['partId'] === memory.opened);
        memory.opened = null;
        (row ?? root.querySelector<HTMLElement>(`#${ADD_OPENER}`))?.focus();
    }, [pane, props.focus, memory]);

    const panes: { readonly [P in LeftPane]: ComponentChildren } = {
        tree: props.tree(memory),
        part: props.settings,
        add: props.additions,
        menuDesign: props.menuDesign,
        partDesign: props.partDesign,
        place: props.placement,
    };

    return (
        <div class="mega-menu-editor__column" ref={column}>
            <EditorTabs tab={props.tab} onTab={props.onTab}>{panes[pane]}</EditorTabs>
        </div>
    );
}
