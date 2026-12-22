/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * One part of the tree as a row: the glyph of its kind, what it is called, what kind of part it is, whether it is the
 * one chosen or the one the preview shows, the control that collapses what stands inside it, and the menu of
 * everything that may be done with it.
 *
 * Every row is one stop of the keyboard's arrows and the tree as a whole is one stop of the Tab key, which is the
 * row marked `tabbable`. A row an admin may move can be dragged by the mouse; one they may only look at cannot.
 *
 * The row's own controls take their presses for themselves: a click on the control that collapses the row, or
 * anywhere in its menu, neither chooses the part nor reaches the keys the row listens for. When the menu closes while
 * the keyboard is still somewhere in the row — which is where the menu puts it back — the row takes it, so the
 * arrows walk the tree again instead of standing on a button.
 *
 * Whether this row's menu is open is the row's own. The row says so on itself, so the stylesheet can keep the menu's
 * button in sight while it is open, and the menu closes itself when a press lands elsewhere on the page.
 *
 * What the name is followed by is whatever the name leaves unsaid — what the part opens, how wide it is, what kind of
 * part somebody titled — and nothing where the name already says it.
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon, MenuButton, usePage } from '@hryvinskyi/admin-ui';
import type { TreeMark } from './tree-marks.ts';
import { INDENT_PX } from './TreeSlot.tsx';
import type { TreeActions } from './use-tree-gesture.ts';
import type { TreeRow } from './tree-layout.ts';

/** Where the row's left edge stands before its depth is counted, as the design draws it. */
const ROW_INSET_PX = 10;

/** What takes a press for itself instead of letting it reach the row. */
const CONTROLS = 'a, button, input, select, textarea, [role="menu"]';

const isControl = (target: EventTarget | null): boolean =>
    target instanceof Element && target.closest(CONTROLS) !== null;

export interface TreeItemProps {
    readonly row: TreeRow;
    /** What the part is called. */
    readonly name: string;
    /** What the name leaves unsaid; empty when it leaves nothing. */
    readonly sub: string;
    readonly selected: boolean;
    /** Whether the preview is showing this part: the row is then the current one of the tree. */
    readonly previewed: boolean;
    /** Whether this is the row the Tab key reaches. */
    readonly tabbable: boolean;
    /** Whether the mouse may pick it up. */
    readonly movable: boolean;
    readonly actions: Pick<TreeActions, 'select' | 'focused' | 'key' | 'dragStart' | 'dragEnd' | 'toggle' | 'offers'>;
    readonly register: (partId: string, element: HTMLElement | null) => void;
    /** What the screen says about the part, after its name. */
    readonly marks?: readonly TreeMark[] | undefined;
}

export function TreeItem(props: TreeItemProps): JSX.Element {
    const { row, actions } = props;
    const { t } = usePage().translator;
    const id = row.part.id;
    const [open, setOpen] = useState(false);
    const element = useRef<HTMLElement | null>(null);
    const wasOpen = useRef(false);
    const offers = actions.offers(id);

    // The menu gives the keyboard back to the button it opened from, which stands inside the row; the row takes it,
    // because the row is what the arrows walk. A menu closed by a press elsewhere leaves the keyboard where it went.
    useEffect(() => {
        const node = element.current;
        if (wasOpen.current && !open && node !== null && node.contains(document.activeElement)) {
            node.focus();
        }
        wasOpen.current = open;
    }, [open]);

    return (
        <div
            ref={(node: HTMLElement | null) => {
                element.current = node;
                props.register(id, node);
            }}
            class="mega-menu-tree__row"
            role="treeitem"
            aria-level={row.depth + 1}
            aria-posinset={row.position}
            aria-setsize={row.siblings}
            aria-selected={props.selected}
            aria-expanded={row.expanded ?? undefined}
            aria-current={props.previewed ? 'true' : undefined}
            tabIndex={props.tabbable ? 0 : -1}
            draggable={props.movable}
            data-part-id={id}
            data-carried={row.carried}
            data-muted={(props.marks ?? []).some((mark) => mark.mutesName === true) ? 'true' : undefined}
            data-menu-open={open ? 'true' : undefined}
            style={{ paddingInlineStart: `${String(ROW_INSET_PX + row.depth * INDENT_PX)}px` }}
            onClick={(event) => {
                if (!isControl(event.target)) {
                    actions.select(id);
                }
            }}
            onFocus={() => actions.focused(id)}
            onKeyDown={(event) => {
                if (!isControl(event.target)) {
                    actions.key(event, id);
                }
            }}
            onDragStart={(event) => actions.dragStart(event, id)}
            onDragEnd={() => actions.dragEnd()}
        >
            {props.movable ? (
                <span class="mega-menu-tree__grip" aria-hidden="true" title={t('editor.tree.grip')}>
                    <Icon name="drag_indicator" size={18} />
                </span>
            ) : null}
            {row.expanded === null ? <span class="mega-menu-tree__noexpand" aria-hidden="true" /> : (
                <button
                    type="button"
                    class="mega-menu-tree__expand"
                    aria-label={t(row.expanded ? 'editor.tree.collapse' : 'editor.tree.expand', props.name)}
                    onClick={() => actions.toggle(id)}
                >
                    <Icon name={row.expanded ? 'expand_more' : 'chevron_right'} size={20} />
                </button>
            )}
            <span class="mega-menu-tree__glyph" aria-hidden="true" data-accent={row.accent ? 'true' : undefined}>
                {row.glyph === '' ? null : <Icon name={row.glyph} size={18} />}
            </span>
            <span class="mega-menu-tree__name">{props.name}</span>
            {props.sub === '' ? null : <span class="mega-menu-tree__sub">{props.sub}</span>}
            {(props.marks ?? []).map((mark) => (
                <span key={`${mark.icon}-${mark.label}`} class="mega-menu-tree__mark" data-tone={mark.tone} title={mark.label}>
                    <Icon name={mark.icon} size={16} filled={mark.filled === true} label={mark.label} />
                </span>
            ))}
            {offers.length === 0 ? null : (
                <span class="mega-menu-tree__more">
                    <MenuButton
                        label={t('editor.tree.menu.open', props.name)}
                        menuLabel={props.name}
                        icon="more_horiz"
                        actions={offers}
                        open={open}
                        onOpenChange={setOpen}
                    />
                </span>
            )}
        </div>
    );
}
